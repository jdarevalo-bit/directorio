const express = require('express');

function createContactsRoutes(contactsController) {
  const router = express.Router();

  router.get('/', contactsController.index);
  router.get('/contacts/new', contactsController.new);
  router.get('/contacts/search', contactsController.search);
  router.get('/contacts/import', contactsController.importForm);
  router.post('/contacts/import/csv', contactsController.importCsv);
  router.get('/contacts/import/google', contactsController.startGoogleImport);
  router.get('/contacts/import/google/callback', contactsController.googleCallback);
  router.post('/contacts', contactsController.create);
  router.get('/contacts/:id', contactsController.show);
  router.get('/contacts/:id/edit', contactsController.edit);
  router.post('/contacts/:id/edit', contactsController.update);

  return router;
}

module.exports = createContactsRoutes;
