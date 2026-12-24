import { AxiosError, AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import type { ApiErrorBody } from '../../types';
import { getErrorMessage } from './client';

const REQUEST_ID = 'a1b2c3d4-0000-4000-8000-000000000000';

/** The error axios rejects with when the API answers `status` with `body`. */
function apiError(status: number, body: ApiErrorBody) {
  const config = { headers: new AxiosHeaders() };
  return new AxiosError('Request failed', AxiosError.ERR_BAD_RESPONSE, config, undefined, {
    status,
    statusText: '',
    headers: {},
    config,
    data: body,
  });
}

describe('getErrorMessage', () => {
  it('adds the first 8 characters of the request id to a 500 INTERNAL_ERROR message', () => {
    const error = apiError(500, {
      error: { code: 'INTERNAL_ERROR', message: 'Erreur interne du serveur.', requestId: REQUEST_ID },
    });

    expect(getErrorMessage(error)).toBe('Erreur interne du serveur. (réf. a1b2c3d4)');
  });

  it('shows any other API error message unchanged', () => {
    const error = apiError(409, { error: { code: 'TICKET_CLOSED', message: 'Ce ticket est fermé.' } });

    expect(getErrorMessage(error)).toBe('Ce ticket est fermé.');
  });

  it('adds no reference when the code is not INTERNAL_ERROR, even with a request id', () => {
    const error = apiError(409, {
      error: { code: 'TICKET_CLOSED', message: 'Ce ticket est fermé.', requestId: REQUEST_ID },
    });

    expect(getErrorMessage(error)).toBe('Ce ticket est fermé.');
  });

  it('shows an INTERNAL_ERROR message unchanged when the body has no request id', () => {
    const error = apiError(500, { error: { code: 'INTERNAL_ERROR', message: 'Erreur interne du serveur.' } });

    expect(getErrorMessage(error)).toBe('Erreur interne du serveur.');
  });

  it('asks to check the network when no response came back', () => {
    const error = new AxiosError('Network Error', AxiosError.ERR_NETWORK, { headers: new AxiosHeaders() });

    expect(getErrorMessage(error)).toBe('Connexion impossible. Vérifiez votre réseau, puis réessayez.');
  });

  it('falls back to a generic message for anything that is not an API error', () => {
    expect(getErrorMessage(new Error('boom'))).toBe('Une erreur est survenue. Réessayez.');
  });
});
