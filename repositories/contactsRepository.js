const Fuse = require('fuse.js');
const { normalizeContactInput } = require('../services/contactNormalizer');

function normalize(s) {
  if (!s) return '';
  return s.normalize('NFD').replace(/\p{Mn}/gu, '').toLowerCase();
}

function normalizeSqlLookup(s) {
  return String(s || '').trim().toLowerCase();
}

function createContactsRepository(db) {
  let fuseIndex = null;

  function buildIndex() {
    const contacts = db.prepare('SELECT * FROM contacts ORDER BY name').all();
    fuseIndex = new Fuse(contacts, {
      keys: [
        { name: 'name',  getFn: c => normalize(c.name) },
        { name: 'contact_type', getFn: c => normalize(c.contact_type) },
        { name: 'identification', getFn: c => normalize(c.identification) },
        { name: 'business_name', getFn: c => normalize(c.business_name) },
        { name: 'first_names', getFn: c => normalize(c.first_names) },
        { name: 'last_names', getFn: c => normalize(c.last_names) },
        { name: 'phone', getFn: c => normalize(c.phone) },
        { name: 'email', getFn: c => normalize(c.email) },
      ],
      threshold: 0.4,
    });
    return fuseIndex;
  }

  return {
    listContacts() {
      return db.prepare('SELECT * FROM contacts ORDER BY name').all();
    },

    findContactById(id) {
      return db.prepare('SELECT * FROM contacts WHERE id = ?').get(id);
    },

    createContact(input) {
      const contact = normalizeContactInput(input);
      const result = db.prepare(`
        INSERT INTO contacts (
          name,
          phone,
          email,
          contact_type,
          identification,
          business_name,
          first_names,
          last_names
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        contact.name,
        contact.phone || null,
        contact.email || null,
        contact.contact_type,
        contact.identification || null,
        contact.business_name || null,
        contact.first_names || null,
        contact.last_names || null
      );

      fuseIndex = null;
      return result.lastInsertRowid;
    },

    searchContacts(q) {
      const normalizedQ = normalize(q);
      if (!normalizedQ) return this.listContacts();

      const fuse = fuseIndex ?? buildIndex();
      return fuse.search(normalizedQ).map(r => r.item);
    },

    updateContact(id, input) {
      const contact = normalizeContactInput(input);
      const result = db.prepare(`
        UPDATE contacts
        SET name = ?,
            phone = ?,
            email = ?,
            contact_type = ?,
            identification = ?,
            business_name = ?,
            first_names = ?,
            last_names = ?
        WHERE id = ?
      `).run(
        contact.name,
        contact.phone || null,
        contact.email || null,
        contact.contact_type,
        contact.identification || null,
        contact.business_name || null,
        contact.first_names || null,
        contact.last_names || null,
        id
      );

      fuseIndex = null;
      return result;
    },

    findDuplicateContact(input) {
      const contact = normalizeContactInput(input);

      if (contact.identification) {
        const duplicate = db.prepare(`
          SELECT * FROM contacts
          WHERE identification = ?
          LIMIT 1
        `).get(contact.identification);

        if (duplicate) return { reason: 'Identificación', contact: duplicate };
      }

      if (contact.email) {
        const duplicate = db.prepare(`
          SELECT * FROM contacts
          WHERE email IS NOT NULL
            AND LOWER(TRIM(email)) = ?
          LIMIT 1
        `).get(normalizeSqlLookup(contact.email));

        if (duplicate) return { reason: 'Correo electrónico', contact: duplicate };
      }

      if (contact.business_name || contact.contact_type === 'empresa') {
        const businessName = normalizeSqlLookup(contact.business_name || contact.name);
        if (businessName) {
          const duplicate = db.prepare(`
            SELECT * FROM contacts
            WHERE LOWER(TRIM(COALESCE(NULLIF(business_name, ''), name))) = ?
            LIMIT 1
          `).get(businessName);

          if (duplicate) return { reason: 'Razón social', contact: duplicate };
        }
      }

      if (contact.first_names && contact.last_names) {
        const firstNames = normalizeSqlLookup(contact.first_names);
        const lastNames = normalizeSqlLookup(contact.last_names);
        const fullName = normalizeSqlLookup(`${contact.first_names} ${contact.last_names}`);
        const duplicate = db.prepare(`
          SELECT * FROM contacts
          WHERE (
              LOWER(TRIM(first_names)) = ?
              AND LOWER(TRIM(last_names)) = ?
            )
            OR LOWER(TRIM(name)) = ?
          LIMIT 1
        `).get(firstNames, lastNames, fullName);

        if (duplicate) return { reason: 'Nombres + Apellidos', contact: duplicate };
      }

      return null;
    },

    createImportAudit({
      executedBy,
      importType,
      processedCount,
      insertedCount,
      duplicatedCount,
      rejectedCount,
    }) {
      return db.prepare(`
        INSERT INTO contact_import_audits (
          executed_by,
          import_type,
          processed_count,
          inserted_count,
          duplicated_count,
          rejected_count
        )
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        executedBy,
        importType,
        processedCount,
        insertedCount,
        duplicatedCount,
        rejectedCount
      );
    },
  };
}

module.exports = createContactsRepository;
