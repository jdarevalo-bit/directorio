const MAX_LENGTHS = {
  name: 160,
  phone: 40,
  email: 160,
  identification: 20,
  business_name: 160,
  first_names: 80,
  last_names: 80,
};

function cleanText(value) {
  if (value === undefined || value === null) return '';
  return String(value).trim().replace(/\s+/g, ' ');
}

function normalizeLookup(value) {
  return cleanText(value)
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase();
}

function normalizeContactType(value) {
  const type = normalizeLookup(value);

  if (!type) return '';

  if (['persona', 'person', 'natural', 'persona natural'].includes(type)) {
    return 'persona';
  }

  if ([
    'empresa',
    'company',
    'compania',
    'compañia',
    'juridica',
    'persona juridica',
    'organizacion',
    'organización',
  ].includes(type)) {
    return 'empresa';
  }

  return '';
}

function normalizeIdentification(value) {
  const raw = cleanText(value);
  if (!raw) return '';
  return raw.replace(/\D/g, '');
}

function pick(input, keys) {
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(input, key)) {
      const value = cleanText(input[key]);
      if (value) return value;
    }
  }

  return '';
}

function buildDisplayName({ contactType, businessName, firstNames, lastNames, name }) {
  if (contactType === 'empresa' && businessName) {
    return businessName;
  }

  const personName = cleanText([firstNames, lastNames].filter(Boolean).join(' '));
  return personName || cleanText(name) || businessName;
}

function normalizeContactInput(input = {}) {
  const contactTypeInput = pick(input, [
    'contact_type',
    'contactType',
    'tipo_contacto',
    'TipoContacto',
    'tipo',
    'type',
  ]);
  const businessName = pick(input, [
    'business_name',
    'businessName',
    'razon_social',
    'RazonSocial',
    'razonSocial',
    'company',
    'organization',
  ]);
  const firstNames = pick(input, [
    'first_names',
    'firstNames',
    'nombres',
    'Nombres',
    'givenName',
  ]);
  const lastNames = pick(input, [
    'last_names',
    'lastNames',
    'apellidos',
    'Apellidos',
    'familyName',
  ]);
  const explicitName = pick(input, ['name', 'nombre', 'displayName']);
  const contactType = normalizeContactType(contactTypeInput)
    || (businessName && !firstNames && !lastNames ? 'empresa' : 'persona');

  return {
    name: buildDisplayName({
      contactType,
      businessName,
      firstNames,
      lastNames,
      name: explicitName,
    }),
    phone: pick(input, ['phone', 'telefono', 'Telefono', 'phoneNumber']),
    email: pick(input, ['email', 'correo', 'Correo', 'CorreoElectronico']).toLowerCase(),
    contact_type: contactType,
    identification: normalizeIdentification(pick(input, [
      'identification',
      'identificacion',
      'Identificacion',
      'numero_identificacion',
      'documento',
    ])),
    business_name: businessName,
    first_names: firstNames,
    last_names: lastNames,
  };
}

module.exports = {
  MAX_LENGTHS,
  cleanText,
  normalizeLookup,
  normalizeContactType,
  normalizeIdentification,
  normalizeContactInput,
};
