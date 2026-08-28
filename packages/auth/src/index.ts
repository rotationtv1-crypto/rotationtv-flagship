import type { SupabaseClient } from '@supabase/supabase-js';
import type { UserRole } from '@rotationtv/types';

export interface AuthConfig {
  supabaseUrl: string;
  supabaseAnonKey: string;
}

export interface SessionUser {
  id: string;
  email: string;
  role: UserRole;
  profileId: string;
  username: string;
}

export class AuthService {
  constructor(private readonly db: SupabaseClient) {}

  async signUp(email: string, password: string, username: string): Promise<{ userId: string }> {
    const { data: authData, error: authError } = await this.db.auth.signUp({
      email,
      password,
      options: {
        data: { username },
      },
    });
    if (authError) throw new AuthError(authError.message, 'SIGNUP_FAILED');
    if (!authData.user) throw new AuthError('No user returned', 'SIGNUP_FAILED');

    // Create profile
    const { error: profileError } = await this.db.from('profiles').insert({
      user_id: authData.user.id,
      username,
      display_name: username,
    });
    if (profileError) throw new AuthError(profileError.message, 'PROFILE_CREATE_FAILED');

    return { userId: authData.user.id };
  }

  async signIn(email: string, password: string): Promise<SessionUser> {
    const { data, error } = await this.db.auth.signInWithPassword({ email, password });
    if (error) throw new AuthError(error.message, 'SIGNIN_FAILED');

    const profile = await this.getProfile(data.user.id);
    return {
      id: data.user.id,
      email: data.user.email!,
      role: profile.role,
      profileId: profile.id,
      username: profile.username,
    };
  }

  async signOut(): Promise<void> {
    await this.db.auth.signOut();
  }

  async getSession(): Promise<SessionUser | null> {
    const { data: { session } } = await this.db.auth.getSession();
    if (!session) return null;

    const profile = await this.getProfile(session.user.id);
    return {
      id: session.user.id,
      email: session.user.email!,
      role: profile.role,
      profileId: profile.id,
      username: profile.username,
    };
  }

  async requireRole(userId: string, requiredRoles: UserRole[]): Promise<boolean> {
    const { data } = await this.db
      .from('profiles')
      .select('role')
      .eq('user_id', userId)
      .single();
    if (!data) return false;
    return requiredRoles.includes(data.role as UserRole);
  }

  private async getProfile(userId: string) {
    const { data, error } = await this.db
      .from('profiles')
      .select('id, username, role')
      .eq('user_id', userId)
      .single();
    if (error || !data) throw new AuthError('Profile not found', 'NOT_FOUND');
    return data;
  }
}

export class AuthError extends Error {
  constructor(message: string, public code: string) {
    super(message);
    this.name = 'AuthError';
  }
}
