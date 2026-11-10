import { handleAuthRequest } from '@/lib/auth/server'

type AuthRouteContext = { params: Promise<{ path: string[] }> }

export const GET = (request: Request, context: AuthRouteContext) =>
  handleAuthRequest('GET', request, context)
export const POST = (request: Request, context: AuthRouteContext) =>
  handleAuthRequest('POST', request, context)
export const PUT = (request: Request, context: AuthRouteContext) =>
  handleAuthRequest('PUT', request, context)
export const DELETE = (request: Request, context: AuthRouteContext) =>
  handleAuthRequest('DELETE', request, context)
export const PATCH = (request: Request, context: AuthRouteContext) =>
  handleAuthRequest('PATCH', request, context)
