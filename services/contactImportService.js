const { parseCsv } = require('./csvParser');
const {
  MAX_LENGTHS,
  normalizeContactInput,
  normalizeContactType,
} = require('./contactNormalizer');
const { isValidIdentification } = require('./identificationValidation');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const FIELD_LABELS = {
  name: 'Nombre',
  phone: 'Teléfono',
  email: 'Correo',
  identification: 'Identificación',
  business_name: 'Razón social',
  first_names: 'Nombres',
  last_names: 'Apellidos',
};

function hasExplicitType(rawContact) {
  return Boolean(rawContact.contact_type || rawContact.contactType || rawContact.tipo_contacto || rawContact.TipoContacto || rawContact.tipo);
}

function validateContact(rawContact) {
  const contact = normalizeContactInput(rawContact);
  const errors = [];

  if (hasExplicitType(rawContact) && !normalizeContactType(
    rawContact.contact_type || rawContact.contactType || rawContact.tipo_contacto || rawContact.TipoContacto || rawContact.tipo
  )) {
    errors.push('Tipo de contacto inválido.');
  }

  if (!contact.contact_type) {
    errors.push('Tipo de contacto obligatorio.');
  }

  if (!contact.name) {
    errors.push('Nombre o razón social obligatorio.');
  }

  if (contact.contact_type === 'persona' && !contact.first_names && !contact.name) {
    errors.push('Nombres obligatorios para contactos tipo persona.');
  }

  if (contact.contact_type === 'empresa' && !contact.business_name && !contact.name) {
    errors.push('Razón social obligatoria para contactos tipo empresa.');
  }

  if (contact.email && !EMAIL_PATTERN.test(contact.email)) {
    errors.push('Formato de correo inválido.');
  }

  if (contact.identification && !isValidIdentification(contact.identification)) {
    errors.push('Número de identificación inválido.');
  }

  Object.entries(MAX_LENGTHS).forEach(([field, maxLength]) => {
    if (contact[field] && contact[field].length > maxLength) {
      errors.push(`${FIELD_LABELS[field]} supera la longitud máxima de ${maxLength} caracteres.`);
    }
  });

  return { contact, errors };
}

function detail(rowNumber, status, contact, reason) {
  return {
    rowNumber,
    status,
    name: contact && contact.name ? contact.name : 'Sin nombre',
    reason,
  };
}

function createEmptyResult({ source, fileName }) {
  return {
    source,
    fileName,
    totalProcessed: 0,
    totalInserted: 0,
    totalDuplicated: 0,
    totalRejected: 0,
    details: [],
    generalErrors: [],
  };
}

function registerAudit(contactsRepository, result, executedBy) {
  contactsRepository.createImportAudit({
    executedBy,
    importType: result.source,
    processedCount: result.totalProcessed,
    insertedCount: result.totalInserted,
    duplicatedCount: result.totalDuplicated,
    rejectedCount: result.totalRejected,
  });
}

function importContacts(rows, contactsRepository, options = {}) {
  const result = createEmptyResult({
    source: options.source || 'csv',
    fileName: options.fileName || '',
  });

  result.totalProcessed = rows.length;

  rows.forEach((row, index) => {
    const rowNumber = row.__rowNumber || index + 1;
    const { contact, errors } = validateContact(row);

    if (errors.length > 0) {
      result.totalRejected += 1;
      result.details.push(detail(rowNumber, 'Rechazado', contact, errors.join(' ')));
      return;
    }

    const duplicate = contactsRepository.findDuplicateContact(contact);
    if (duplicate) {
      result.totalDuplicated += 1;
      result.details.push(detail(
        rowNumber,
        'Duplicado',
        contact,
        `${duplicate.reason}: ya existe "${duplicate.contact.name}".`
      ));
      return;
    }

    try {
      const id = contactsRepository.createContact(contact);
      result.totalInserted += 1;
      result.details.push(detail(rowNumber, 'Insertado', { ...contact, id }, 'Contacto creado.'));
    } catch (error) {
      result.totalRejected += 1;
      result.details.push(detail(rowNumber, 'Rechazado', contact, `Error al insertar: ${error.message}`));
    }
  });

  registerAudit(contactsRepository, result, options.executedBy || 'sistema');
  return result;
}

function importContactsFromCsv(csvText, contactsRepository, options = {}) {
  const parsed = parseCsv(csvText);
  const result = createEmptyResult({
    source: 'csv',
    fileName: options.fileName || '',
  });

  result.headers = parsed.headers;
  result.ignoredHeaders = parsed.ignoredHeaders;
  result.generalErrors = parsed.errors;

  if (parsed.errors.length > 0 && parsed.rows.length === 0) {
    registerAudit(contactsRepository, result, options.executedBy || 'sistema');
    return result;
  }

  const importResult = importContacts(parsed.rows, contactsRepository, {
    source: 'csv',
    fileName: options.fileName || '',
    executedBy: options.executedBy,
  });

  importResult.headers = parsed.headers;
  importResult.ignoredHeaders = parsed.ignoredHeaders;
  importResult.generalErrors = parsed.errors;
  return importResult;
}

module.exports = {
  importContacts,
  importContactsFromCsv,
  validateContact,
};
