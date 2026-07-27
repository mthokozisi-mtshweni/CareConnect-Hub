const bcrypt = require('bcryptjs');

const password = process.argv[2] || 'Admin@123';

const hash = bcrypt.hashSync(password, 10);

console.log(hash);