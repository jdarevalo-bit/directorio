const {
  importContacts,
  importContactsFromCsv,
} = require('../services/contactImportService');

function getExecutedBy(req) {
  return req.get('x-user')
    || req.get('x-forwarded-user')
    || process.env.CONTACTS_IMPORT_USER
    || process.env.USERNAME
    || process.env.USER
    || 'sistema';
}

function createContactsController({ contactsRepository, googleContactsClient }) {
  return {
    index(req, res) {
      const contacts = contactsRepository.listContacts();
      res.render('contacts/index', { title: 'Directorio', contacts });
    },

    search(req, res) {
      const q = (req.query.q || '').trim();
      const contacts = q
        ? contactsRepository.searchContacts(q)
        : contactsRepository.listContacts();
      res.render('contacts/search-results', { layout: false, contacts });
    },

    new(req, res) {
      res.render('contacts/new', {
        title: 'Añadir contacto',
        contact: { contact_type: 'persona' },
      });
    },

    create(req, res) {
      contactsRepository.createContact(req.body);
      res.redirect('/');
    },

    show(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return res.status(404).render('error', {
          title: 'Contacto no encontrado',
          message: 'Contacto no encontrado',
        });
      }

      return res.render('contacts/show', { title: contact.name, contact });
    },

    edit(req, res) {
      const contact = contactsRepository.findContactById(req.params.id);

      if (!contact) {
        return res.status(404).render('error', {
          title: 'Contacto no encontrado',
          message: 'Contacto no encontrado',
        });
      }

      return res.render('contacts/edit', { title: 'Editar contacto', contact });
    },

    update(req, res) {
      contactsRepository.updateContact(req.params.id, req.body);
      res.redirect(`/contacts/${req.params.id}`);
    },

    importForm(req, res) {
      res.render('contacts/import', {
        title: 'Importar contactos',
        googleConfigured: googleContactsClient.isConfigured(),
        googleScope: googleContactsClient.CONTACTS_SCOPE,
      });
    },

    importCsv(req, res) {
      const result = importContactsFromCsv(req.body.csv || '', contactsRepository, {
        executedBy: getExecutedBy(req),
        fileName: req.body.file_name || '',
      });

      res.status(result.generalErrors.length && result.totalProcessed === 0 ? 400 : 200)
        .render('contacts/import-result', {
          title: 'Resultado de importación',
          result,
        });
    },

    startGoogleImport(req, res) {
      if (!googleContactsClient.isConfigured()) {
        return res.status(400).render('contacts/import', {
          title: 'Importar contactos',
          googleConfigured: false,
          googleScope: googleContactsClient.CONTACTS_SCOPE,
          googleError: 'La integración con Google Contacts no está configurada.',
        });
      }

      const redirectUri = googleContactsClient.resolveRedirectUri(req);
      return res.redirect(googleContactsClient.buildAuthorizationUrl({ redirectUri }));
    },

    async googleCallback(req, res) {
      if (req.query.error) {
        return res.status(400).render('contacts/import-result', {
          title: 'Resultado de importación',
          result: {
            source: 'google',
            totalProcessed: 0,
            totalInserted: 0,
            totalDuplicated: 0,
            totalRejected: 0,
            details: [],
            generalErrors: [`Google rechazó la autorización: ${req.query.error}.`],
          },
        });
      }

      try {
        const redirectUri = googleContactsClient.resolveRedirectUri(req);
        const accessToken = await googleContactsClient.exchangeCodeForToken({
          code: req.query.code,
          state: req.query.state,
          redirectUri,
        });
        const contacts = await googleContactsClient.listContacts(accessToken);
        const result = importContacts(contacts, contactsRepository, {
          source: 'google',
          executedBy: getExecutedBy(req),
        });

        return res.render('contacts/import-result', {
          title: 'Resultado de importación',
          result,
        });
      } catch (error) {
        return res.status(502).render('contacts/import-result', {
          title: 'Resultado de importación',
          result: {
            source: 'google',
            totalProcessed: 0,
            totalInserted: 0,
            totalDuplicated: 0,
            totalRejected: 0,
            details: [],
            generalErrors: [error.message],
          },
        });
      }
    },
  };
}

module.exports = createContactsController;
