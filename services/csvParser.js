const { cleanText } = require('./contactNormalizer');

const HEADER_ALIASES = {
  tipo: 'contact_type',
  tipocontacto: 'contact_type',
  contacttype: 'contact_type',
  contact_type: 'contact_type',
  tipo_contacto: 'contact_type',
  identificacion: 'identification',
  numeroidentificacion: 'identification',
  numero_identificacion: 'identification',
  cedula: 'identification',
  ruc: 'identification',
  documento: 'identification',
  razonsocial: 'business_name',
  razon_social: 'business_name',
  razon: 'business_name',
  empresa: 'business_name',
  company: 'business_name',
  organization: 'business_name',
  organizacion: 'business_name',
  nombres: 'first_names',
  nombre: 'first_names',
  firstnames: 'first_names',
  first_names: 'first_names',
  givenname: 'first_names',
  apellidos: 'last_names',
  apellido: 'last_names',
  lastnames: 'last_names',
  last_names: 'last_names',
  familyname: 'last_names',
  correo: 'email',
  email: 'email',
  mail: 'email',
  correoelectronico: 'email',
  correo_electronico: 'email',
  telefono: 'phone',
  phone: 'phone',
  celular: 'phone',
  movil: 'phone',
};

function normalizeHeader(value) {
  return cleanText(value)
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '');
}

function countDelimiter(line, delimiter) {
  let count = 0;
  let quoted = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];

    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && char === delimiter) {
      count += 1;
    }
  }

  return count;
}

function detectDelimiter(text) {
  const firstLine = String(text).split(/\r\n|\n|\r/).find(line => line.trim()) || '';
  const candidates = [',', ';', '\t'];

  return candidates
    .map(delimiter => ({ delimiter, count: countDelimiter(firstLine, delimiter) }))
    .sort((a, b) => b.count - a.count)[0].delimiter;
}

function parseRecords(text, delimiter) {
  const records = [];
  let current = '';
  let row = [];
  let quoted = false;
  let line = 1;
  let recordLine = 1;

  function pushRecord() {
    row.push(current);
    records.push({ values: row, line: recordLine });
    current = '';
    row = [];
    recordLine = line;
  }

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];

    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
      continue;
    }

    if (!quoted && char === delimiter) {
      row.push(current);
      current = '';
      continue;
    }

    if (!quoted && (char === '\n' || char === '\r')) {
      pushRecord();

      if (char === '\r' && text[i + 1] === '\n') {
        i += 1;
      }

      line += 1;
      recordLine = line;
      continue;
    }

    if (char === '\n') {
      line += 1;
    }

    current += char;
  }

  if (current || row.length > 0) {
    pushRecord();
  }

  return { records, quoted };
}

function isEmptyRecord(record) {
  return record.values.every(value => !cleanText(value));
}

function parseCsv(text) {
  const source = String(text || '').replace(/^\uFEFF/, '');
  const errors = [];

  if (!source.trim()) {
    return { rows: [], headers: [], ignoredHeaders: [], errors: ['El archivo CSV está vacío.'] };
  }

  const delimiter = detectDelimiter(source);
  const parsed = parseRecords(source, delimiter);
  const records = parsed.records.filter(record => !isEmptyRecord(record));

  if (parsed.quoted) {
    errors.push('El archivo CSV tiene comillas sin cerrar.');
  }

  if (records.length === 0) {
    return { rows: [], headers: [], ignoredHeaders: [], errors: ['El archivo CSV no contiene filas.'] };
  }

  const headerRecord = records[0];
  const headers = headerRecord.values.map(value => cleanText(value));
  const fields = headers.map(header => HEADER_ALIASES[normalizeHeader(header)] || '');
  const ignoredHeaders = headers.filter((header, index) => header && !fields[index]);

  if (!fields.some(Boolean)) {
    errors.push('No se encontraron columnas reconocidas para importar contactos.');
  }

  const rows = records.slice(1).map((record) => {
    const row = { __rowNumber: record.line };

    fields.forEach((field, index) => {
      if (!field) return;
      row[field] = cleanText(record.values[index] || '');
    });

    return row;
  });

  return { rows, headers, ignoredHeaders, errors };
}

module.exports = {
  parseCsv,
  normalizeHeader,
};
