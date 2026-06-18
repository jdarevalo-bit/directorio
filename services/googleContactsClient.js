const crypto = require('crypto');

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const CONNECTIONS_URL = 'https://people.googleapis.com/v1/people/me/connections';
const CONTACTS_SCOPE = 'https://www.googleapis.com/auth/contacts.readonly';
const STATE_MAX_AGE_MS = 10 * 60 * 1000;

function createSignature(secret, payload) {
  return crypto.createHmac('sha256', secret).update(payload).digest('base64url');
}

function signState(secret) {
  const payload = Buffer.from(JSON.stringify({
    nonce: crypto.randomBytes(16).toString('hex'),
    issuedAt: Date.now(),
  })).toString('base64url');

  return `${payload}.${createSignature(secret, payload)}`;
}

function verifyState(secret, state) {
  const [payload, signature] = String(state || '').split('.');
  if (!payload || !signature) return false;

  const expected = createSignature(secret, payload);
  const actualBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);

  if (actualBuffer.length !== expectedBuffer.length) return false;
  if (!crypto.timingSafeEqual(actualBuffer, expectedBuffer)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Date.now() - Number(data.issuedAt) <= STATE_MAX_AGE_MS;
  } catch (_error) {
    return false;
  }
}

function firstValue(collection, field) {
  const item = Array.isArray(collection) ? collection.find(entry => entry && entry[field]) : null;
  return item ? item[field] : '';
}

function mapGooglePerson(person, index) {
  const name = Array.isArray(person.names) ? person.names[0] || {} : {};
  const organizationName = firstValue(person.organizations, 'name');
  const email = firstValue(person.emailAddresses, 'value');
  const phone = firstValue(person.phoneNumbers, 'value');
  const firstNames = name.givenName || '';
  const lastNames = name.familyName || '';
  const displayName = name.displayName || [firstNames, lastNames].filter(Boolean).join(' ')
    || organizationName || email || phone;
  const contactType = !firstNames && !lastNames && organizationName ? 'empresa' : 'persona';

  return {
    __rowNumber: index + 1,
    contact_type: contactType,
    first_names: contactType === 'persona' ? (firstNames || displayName) : '',
    last_names: contactType === 'persona' ? lastNames : '',
    business_name: contactType === 'empresa' ? organizationName : '',
    name: displayName,
    email,
    phone,
  };
}

function createGoogleContactsClient({ env = process.env } = {}) {
  function getConfig() {
    const clientId = env.GOOGLE_CLIENT_ID || '';
    const clientSecret = env.GOOGLE_CLIENT_SECRET || '';
    const stateSecret = env.GOOGLE_OAUTH_STATE_SECRET || clientSecret;

    return { clientId, clientSecret, stateSecret };
  }

  function isConfigured() {
    const { clientId, clientSecret, stateSecret } = getConfig();
    return Boolean(clientId && clientSecret && stateSecret);
  }

  function resolveRedirectUri(req) {
    if (env.GOOGLE_REDIRECT_URI) return env.GOOGLE_REDIRECT_URI;
    return `${req.protocol}://${req.get('host')}/contacts/import/google/callback`;
  }

  function buildAuthorizationUrl({ redirectUri }) {
    const { clientId, stateSecret } = getConfig();
    const url = new URL(AUTH_URL);

    url.searchParams.set('client_id', clientId);
    url.searchParams.set('redirect_uri', redirectUri);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', CONTACTS_SCOPE);
    url.searchParams.set('access_type', 'offline');
    url.searchParams.set('include_granted_scopes', 'true');
    url.searchParams.set('prompt', 'select_account');
    url.searchParams.set('state', signState(stateSecret));

    return url.toString();
  }

  async function exchangeCodeForToken({ code, redirectUri, state }) {
    const { clientId, clientSecret, stateSecret } = getConfig();

    if (!code) {
      throw new Error('Google no devolvió un código de autorización.');
    }

    if (!verifyState(stateSecret, state)) {
      throw new Error('Estado OAuth inválido o expirado.');
    }

    const body = new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    });

    const response = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    const payload = await response.json();

    if (!response.ok) {
      throw new Error(payload.error_description || payload.error || 'No se pudo obtener el token de Google.');
    }

    if (!payload.access_token) {
      throw new Error('Google no devolvió un token de acceso.');
    }

    return payload.access_token;
  }

  async function listContacts(accessToken) {
    const people = [];
    let pageToken = '';

    do {
      const url = new URL(CONNECTIONS_URL);
      url.searchParams.set('personFields', 'names,emailAddresses,phoneNumbers,organizations');
      url.searchParams.set('pageSize', '1000');
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const payload = await response.json();

      if (!response.ok) {
        throw new Error(payload.error && payload.error.message
          ? payload.error.message
          : 'No se pudieron leer los contactos de Google.');
      }

      people.push(...(payload.connections || []));
      pageToken = payload.nextPageToken || '';
    } while (pageToken);

    return people.map(mapGooglePerson);
  }

  return {
    CONTACTS_SCOPE,
    isConfigured,
    resolveRedirectUri,
    buildAuthorizationUrl,
    exchangeCodeForToken,
    listContacts,
  };
}

module.exports = createGoogleContactsClient;
