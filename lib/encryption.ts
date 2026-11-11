// Medical records and sensitive data encryption

export class EncryptionManager {
  static async generateKey(): Promise<CryptoKey> {
    return await crypto.subtle.generateKey(
      {
        name: 'AES-GCM',
        length: 256,
      },
      true,
      ['encrypt', 'decrypt']
    );
  }

  static async encryptData(data: string, key: CryptoKey): Promise<string> {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoder = new TextEncoder();
    const encoded = encoder.encode(data);

    const encrypted = await crypto.subtle.encrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      encoded
    );

    // Combine IV and encrypted data
    const combined = new Uint8Array(iv.length + encrypted.byteLength);
    combined.set(iv);
    combined.set(new Uint8Array(encrypted), iv.length);

    // Convert to base64 for storage
    return this.arrayBufferToBase64(combined);
  }

  static async decryptData(encryptedData: string, key: CryptoKey): Promise<string> {
    const combined = this.base64ToArrayBuffer(encryptedData);
    const iv = combined.slice(0, 12);
    const encrypted = combined.slice(12);

    const decrypted = await crypto.subtle.decrypt(
      {
        name: 'AES-GCM',
        iv,
      },
      key,
      encrypted
    );

    const decoder = new TextDecoder();
    return decoder.decode(decrypted);
  }

  static async exportKey(key: CryptoKey): Promise<string> {
    const exported = await crypto.subtle.exportKey('raw', key);
    return this.arrayBufferToBase64(exported);
  }

  static async importKey(keyData: string): Promise<CryptoKey> {
    const data = this.base64ToArrayBuffer(keyData);
    return await crypto.subtle.importKey(
      'raw',
      data,
      { name: 'AES-GCM' },
      true,
      ['encrypt', 'decrypt']
    );
  }

  private static arrayBufferToBase64(buffer: Uint8Array | ArrayBuffer): string {
    const bytes = buffer instanceof ArrayBuffer ? new Uint8Array(buffer) : buffer;
    let binary = '';
    for (let i = 0; i < bytes.byteLength; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  }

  private static base64ToArrayBuffer(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  }
}

// Medical record encryption wrapper
export interface EncryptedMedicalRecord {
  encryptedData: string;
  keyId: string;
  algorithm: 'AES-256-GCM';
  createdAt: number;
}

export async function encryptMedicalRecord(
  record: unknown,
  key: CryptoKey
): Promise<EncryptedMedicalRecord> {
  const jsonString = JSON.stringify(record);
  if (typeof jsonString !== 'string') {
    throw new Error('Medical record cannot be serialized.')
  }
  const encryptedData = await EncryptionManager.encryptData(jsonString, key);

  return {
    encryptedData,
    keyId: 'primary',
    algorithm: 'AES-256-GCM',
    createdAt: Date.now(),
  };
}

export async function decryptMedicalRecord(
  encryptedRecord: EncryptedMedicalRecord,
  key: CryptoKey
): Promise<unknown> {
  const decryptedString = await EncryptionManager.decryptData(
    encryptedRecord.encryptedData,
    key
  );
  const record: unknown = JSON.parse(decryptedString)
  return record
}

// Hash sensitive data for verification
export async function hashSensitiveData(data: string): Promise<string> {
  const encoder = new TextEncoder();
  const dataBuffer = encoder.encode(data);
  const hashBuffer = await crypto.subtle.digest('SHA-256', dataBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Verify integrity of encrypted data
export async function verifyDataIntegrity(
  data: string,
  hash: string
): Promise<boolean> {
  const computedHash = await hashSensitiveData(data);
  return computedHash === hash;
}
