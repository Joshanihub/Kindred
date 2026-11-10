CREATE TABLE IF NOT EXISTS public.stripe_webhook_events (
  id text PRIMARY KEY,
  event_type text NOT NULL,
  processed_at timestamptz,
  payload jsonb NOT NULL,
  attempts integer NOT NULL DEFAULT 1 CHECK (attempts > 0),
  last_error text
);

ALTER TABLE public.stripe_webhook_events ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.process_stripe_webhook(
  p_event_id text,
  p_event_type text,
  p_payload jsonb
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_inserted boolean;
  v_object jsonb;
  v_payment_intent_id text;
  v_donation_id uuid;
  v_campaign_id uuid;
  v_amount bigint;
  v_old_status text;
  v_charge jsonb;
BEGIN
  IF p_event_id IS NULL
     OR p_event_id = ''
     OR p_event_type IS NULL
     OR p_event_type = ''
     OR jsonb_typeof(p_payload) IS DISTINCT FROM 'object'
     OR p_payload->>'id' IS DISTINCT FROM p_event_id
     OR p_payload->>'type' IS DISTINCT FROM p_event_type THEN
    RAISE EXCEPTION 'Invalid Stripe event payload'
      USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.stripe_webhook_events (
    id,
    event_type,
    payload
  )
  VALUES (
    p_event_id,
    p_event_type,
    p_payload
  )
  ON CONFLICT (id) DO UPDATE
    SET attempts = public.stripe_webhook_events.attempts + 1,
        event_type = EXCLUDED.event_type,
        payload = EXCLUDED.payload
    WHERE public.stripe_webhook_events.processed_at IS NULL
  RETURNING true INTO v_inserted;

  IF NOT FOUND THEN
    RETURN 'duplicate';
  END IF;

  v_object := COALESCE(p_payload->'data'->'object', '{}'::jsonb);

  IF p_event_type = 'payment_intent.succeeded' THEN
    v_payment_intent_id := v_object->>'id';

    IF v_payment_intent_id IS NULL THEN
      UPDATE public.stripe_webhook_events
      SET last_error = 'Payment intent ID is missing from event.'
      WHERE id = p_event_id;
      RETURN 'retry';
    END IF;

    SELECT id, campaign_id, amount, status
    INTO v_donation_id, v_campaign_id, v_amount, v_old_status
    FROM public.donations
    WHERE stripe_payment_intent_id = v_payment_intent_id
    FOR UPDATE;

    IF NOT FOUND THEN
      UPDATE public.stripe_webhook_events
      SET last_error = 'No donation matches the payment intent.'
      WHERE id = p_event_id;
      RETURN 'retry';
    END IF;

    v_charge := v_object->'latest_charge';

    UPDATE public.donations
    SET status = 'succeeded',
        stripe_charge_id = COALESCE(
          CASE WHEN jsonb_typeof(v_charge) = 'object'
            THEN v_charge->>'id'
            ELSE NULL
          END,
          stripe_charge_id
        ),
        stripe_receipt_url = COALESCE(
          CASE WHEN jsonb_typeof(v_charge) = 'object'
            THEN v_charge->>'receipt_url'
            ELSE NULL
          END,
          stripe_receipt_url
        ),
        updated_at = now()
    WHERE id = v_donation_id;

    IF v_old_status IS DISTINCT FROM 'succeeded' THEN
      UPDATE public.campaigns
      SET raised_amount = COALESCE(raised_amount, 0) + v_amount,
          updated_at = now()
      WHERE id = v_campaign_id;
    END IF;

  ELSIF p_event_type = 'payment_intent.payment_failed' THEN
    v_payment_intent_id := v_object->>'id';

    SELECT id, status
    INTO v_donation_id, v_old_status
    FROM public.donations
    WHERE stripe_payment_intent_id = v_payment_intent_id
    FOR UPDATE;

    IF NOT FOUND THEN
      UPDATE public.stripe_webhook_events
      SET last_error = 'No donation matches the payment intent.'
      WHERE id = p_event_id;
      RETURN 'retry';
    END IF;

    IF v_old_status IN ('pending', 'failed') THEN
      UPDATE public.donations
      SET status = 'failed',
          failure_code = v_object->'last_payment_error'->>'code',
          failure_message = v_object->'last_payment_error'->>'message',
          updated_at = now()
      WHERE id = v_donation_id;
    END IF;

  ELSIF p_event_type = 'charge.refunded' THEN
    IF jsonb_typeof(v_object->'payment_intent') = 'object' THEN
      v_payment_intent_id := v_object->'payment_intent'->>'id';
    ELSE
      v_payment_intent_id := v_object->>'payment_intent';
    END IF;

    IF v_payment_intent_id IS NOT NULL THEN
      SELECT id
      INTO v_donation_id
      FROM public.donations
      WHERE stripe_payment_intent_id = v_payment_intent_id
      FOR UPDATE;

      IF NOT FOUND THEN
        UPDATE public.stripe_webhook_events
        SET last_error = 'No donation matches the refunded payment intent.'
        WHERE id = p_event_id;
        RETURN 'retry';
      END IF;

      UPDATE public.donations
      SET status = CASE
            WHEN COALESCE(NULLIF(v_object->>'amount_refunded', '')::bigint, 0)
                 >= COALESCE(NULLIF(v_object->>'amount', '')::bigint, 0)
              THEN 'refunded'
            ELSE 'succeeded'
          END,
          stripe_charge_id = v_object->>'id',
          stripe_receipt_url = v_object->>'receipt_url',
          refunded_amount = COALESCE(
            NULLIF(v_object->>'amount_refunded', '')::bigint,
            0
          ),
          refund_reason = v_object->'refunds'->'data'->0->>'reason',
          updated_at = now()
      WHERE id = v_donation_id;
    END IF;
  END IF;

  UPDATE public.stripe_webhook_events
  SET processed_at = now(),
      last_error = NULL
  WHERE id = p_event_id;

  RETURN 'processed';
END;
$$;

REVOKE ALL ON FUNCTION public.process_stripe_webhook(text, text, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.process_stripe_webhook(text, text, jsonb) TO accord_local_dev;
