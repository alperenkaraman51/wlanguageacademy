export type UserRole = 'ADMIN' | 'PARENT';

export interface AuthUser {
  id: string;
  email: string;
  phone: string | null;
  full_name: string;
  role: UserRole;
  must_change_password: number;
}

export interface AuthSession {
  id: string;
  user_id: string;
  csrf_token: string;
  expires_at: string;
}

export interface EnvBindings {
  DB: D1Database;
  DOCS_BUCKET?: R2Bucket;
  ASSETS: Fetcher;
  APP_ENV: string;
  INITIAL_ADMIN_EMAIL: string;
  INITIAL_ADMIN_PASSWORD?: string;
  SITE_ORIGIN: string;
}

export interface AppVariables {
  user: AuthUser;
  session: AuthSession;
  parentId: string | null;
}

export type AppContext = {
  Bindings: EnvBindings;
  Variables: AppVariables;
};
