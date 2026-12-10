declare module "jsonwebtoken" {
  export interface SignOptions {
    expiresIn?: string | number;
  }
  export interface JwtPayload {
    sub?: string;
    email?: string;
    iat?: number;
    exp?: number;
    [key: string]: unknown;
  }
  export function sign(
    payload: string | object | Buffer,
    secretOrPrivateKey: string,
    options?: SignOptions,
  ): string;
  export function verify(
    token: string,
    secretOrPublicKey: string,
  ): string | JwtPayload;
}
