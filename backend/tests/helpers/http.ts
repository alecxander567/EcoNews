import request from 'supertest';

import { createApp } from '../../src/app';

export const app = createApp();

export const API = '/api/v1';

export interface SignUpPayload {
  email?: string;
  password?: string;
  username?: string;
  displayName?: string;
  deviceName?: string;
  deviceId?: string;
}

export const defaultSignUp: Required<
  Pick<SignUpPayload, 'email' | 'password' | 'username' | 'displayName'>
> = {
  email: 'reader@example.com',
  password: 'Password123!',
  username: 'econews_reader',
  displayName: 'EcoNews Reader',
};

export function signUp(payload: SignUpPayload = {}) {
  return request(app)
    .post(`${API}/auth/signup`)
    .send({ ...defaultSignUp, ...payload });
}

export function login(payload: { email: string; password: string }) {
  return request(app).post(`${API}/auth/login`).send(payload);
}

export function refresh(refreshToken: string) {
  return request(app).post(`${API}/auth/refresh`).send({ refreshToken });
}

export function logout(refreshToken: string) {
  return request(app).post(`${API}/auth/logout`).send({ refreshToken });
}

export function currentUser(accessToken: string) {
  return request(app).get(`${API}/users/me`).set('Authorization', `Bearer ${accessToken}`);
}
