const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const request = require('supertest');

const { createApp } = require('../app');

function createTestApp() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'directorio-test-'));
  const dbPath = path.join(dir, 'contacts.db');
  const app = createApp({ dbPath });

  return {
    app,
    close() {
      app.locals.db.close();
      fs.rmSync(dir, { recursive: true, force: true });
    },
  };
}

test('GET / renders the contacts index', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app).get('/');

    assert.equal(response.status, 200);
    assert.match(response.text, /Directorio/);
    assert.match(response.text, /A.*adir contacto/);
  } finally {
    close();
  }
});

test('POST /contacts creates a contact and redirects to the index', async () => {
  const { app, close } = createTestApp();

  try {
    const createResponse = await request(app)
      .post('/contacts')
      .type('form')
      .send({ name: 'Ada Lovelace', phone: '123', email: 'ada@example.com' });

    assert.equal(createResponse.status, 302);
    assert.equal(createResponse.headers.location, '/');

    const indexResponse = await request(app).get('/');

    assert.equal(indexResponse.status, 200);
    assert.match(indexResponse.text, /Ada Lovelace/);
    assert.match(indexResponse.text, /ada@example.com/);
  } finally {
    close();
  }
});

test('GET /contacts/:id renders an existing contact', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send({ name: 'Grace Hopper', phone: '456', email: 'grace@example.com' });

    const response = await request(app).get('/contacts/1');

    assert.equal(response.status, 200);
    assert.match(response.text, /Grace Hopper/);
    assert.match(response.text, /456/);
  } finally {
    close();
  }
});

test('GET /contacts/:id/edit renders the edit form', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send({ name: 'Katherine Johnson', phone: '789', email: 'kat@example.com' });

    const response = await request(app).get('/contacts/1/edit');

    assert.equal(response.status, 200);
    assert.match(response.text, /Editar contacto/);
    assert.match(response.text, /Katherine Johnson/);
  } finally {
    close();
  }
});

test('POST /contacts/:id/edit updates a contact and redirects to detail', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send({ name: 'Old Name', phone: '111', email: 'old@example.com' });

    const updateResponse = await request(app)
      .post('/contacts/1/edit')
      .type('form')
      .send({ name: 'New Name', phone: '222', email: 'new@example.com' });

    assert.equal(updateResponse.status, 302);
    assert.equal(updateResponse.headers.location, '/contacts/1');

    const detailResponse = await request(app).get('/contacts/1');

    assert.equal(detailResponse.status, 200);
    assert.match(detailResponse.text, /New Name/);
    assert.match(detailResponse.text, /new@example.com/);
  } finally {
    close();
  }
});

test('GET /contacts/:id returns 404 for a missing contact', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app).get('/contacts/999');

    assert.equal(response.status, 404);
    assert.match(response.text, /Contacto no encontrado/);
  } finally {
    close();
  }
});

test('GET /contacts/search?q= devuelve contacto que coincide', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send({ name: 'Ada Lovelace', phone: '123', email: 'ada@example.com' });
    await request(app).post('/contacts').type('form').send({ name: 'Grace Hopper', phone: '456', email: 'grace@example.com' });
    const res = await request(app).get('/contacts/search?q=ada');
    assert.equal(res.status, 200);
    assert.match(res.text, /Ada Lovelace/);
  } finally { close(); }
});

test('GET /contacts/search?q= excluye contactos que no coinciden', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send({ name: 'Ada Lovelace', phone: '123', email: 'ada@example.com' });
    await request(app).post('/contacts').type('form').send({ name: 'Grace Hopper', phone: '456', email: 'grace@example.com' });
    const res = await request(app).get('/contacts/search?q=ada');
    assert.equal(res.status, 200);
    assert.doesNotMatch(res.text, /Grace Hopper/);
  } finally { close(); }
});

test('GET /contacts/search?q= encuentra nombres con tildes sin tipear el acento', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send({ name: 'Andrés García', phone: '789', email: 'andres@example.com' });
    const res = await request(app).get('/contacts/search?q=andres');
    assert.equal(res.status, 200);
    assert.match(res.text, /Andrés García/);
  } finally { close(); }
});

test('GET /contacts/search con q vacío devuelve todos los contactos', async () => {
  const { app, close } = createTestApp();
  try {
    await request(app).post('/contacts').type('form').send({ name: 'Ada Lovelace', phone: '123', email: 'ada@example.com' });
    await request(app).post('/contacts').type('form').send({ name: 'Grace Hopper', phone: '456', email: 'grace@example.com' });
    const res = await request(app).get('/contacts/search?q=');
    assert.equal(res.status, 200);
    assert.match(res.text, /Ada Lovelace/);
    assert.match(res.text, /Grace Hopper/);
  } finally { close(); }
});

test('GET /contacts/import renders the import page', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app).get('/contacts/import');

    assert.equal(response.status, 200);
    assert.match(response.text, /Importar contactos/);
    assert.match(response.text, /Importar CSV/);
    assert.match(response.text, /Google Contacts/);
  } finally {
    close();
  }
});

test('POST /contacts/import/csv imports valid contacts and reports duplicates and errors', async () => {
  const { app, close } = createTestApp();

  try {
    await request(app)
      .post('/contacts')
      .type('form')
      .send({ name: 'Ada Lovelace', phone: '123', email: 'ada@example.com' });

    const csv = [
      'TipoContacto,Identificacion,RazonSocial,Nombres,Apellidos,Correo,Telefono,Extra',
      'persona,1712345675,,Grace,Hopper,grace@example.com,456,ignorado',
      'persona,,,Ada,Lovelace,ada@example.com,111,duplicado',
      'empresa,1790085783001,ACME S.A.,,,ventas@acme.ec,222,ignorado',
      'persona,1712345670,,Bad,Id,bad@example.com,333,identificacion',
      'persona,,,No Email,Test,not-email,444,correo',
    ].join('\n');

    const response = await request(app)
      .post('/contacts/import/csv')
      .type('form')
      .send({ csv, file_name: 'contactos.csv' });

    assert.equal(response.status, 200);
    assert.match(response.text, /Total procesados/);
    assert.match(response.text, /Duplicado/);
    assert.match(response.text, /Número de identificación inválido/);
    assert.match(response.text, /Formato de correo inválido/);

    const contacts = app.locals.db.prepare('SELECT * FROM contacts ORDER BY id').all();
    assert.equal(contacts.length, 3);
    assert.ok(contacts.some(contact => contact.name === 'Grace Hopper'));
    assert.ok(contacts.some(contact => contact.name === 'ACME S.A.' && contact.contact_type === 'empresa'));

    const audit = app.locals.db
      .prepare('SELECT * FROM contact_import_audits ORDER BY id DESC LIMIT 1')
      .get();
    assert.equal(audit.import_type, 'csv');
    assert.equal(audit.processed_count, 5);
    assert.equal(audit.inserted_count, 2);
    assert.equal(audit.duplicated_count, 1);
    assert.equal(audit.rejected_count, 2);
  } finally {
    close();
  }
});

test('GET /contacts/import/google requires OAuth configuration', async () => {
  const { app, close } = createTestApp();

  try {
    const response = await request(app).get('/contacts/import/google');

    assert.equal(response.status, 400);
    assert.match(response.text, /no está configurada/);
  } finally {
    close();
  }
});
