const test = require('node:test');
const assert = require('node:assert/strict');
const User = require('../models/User');
const { updateUser, deleteUser } = require('../controllers/authController');

const originalFindById = User.findById;

test.afterEach(() => {
  User.findById = originalFindById;
});

const createResponse = () => ({
  statusCode: 200,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test('staff cannot assign roles while updating users', async () => {
  let saved = false;
  User.findById = async () => ({
    _id: { toString: () => 'target-user' },
    role: 'viewer',
    save: async () => { saved = true; },
  });
  const res = createResponse();

  await updateUser({
    params: { id: 'target-user' },
    user: { _id: { toString: () => 'staff-user' }, role: 'staff' },
    body: { role: 'admin' },
  }, res);

  assert.equal(res.statusCode, 403);
  assert.equal(saved, false);
});

test('users cannot delete their own account', async () => {
  let deleted = false;
  User.findById = async () => ({
    _id: { toString: () => 'current-user' },
    role: 'admin',
    deleteOne: async () => { deleted = true; },
  });
  const res = createResponse();

  await deleteUser({
    params: { id: 'current-user' },
    user: { _id: { toString: () => 'current-user' }, role: 'admin' },
  }, res);

  assert.equal(res.statusCode, 400);
  assert.equal(deleted, false);
});
