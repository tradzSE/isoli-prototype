process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'mysql://root:test@localhost:3306/isoli_test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-key-123456';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-key-123456';
process.env.ALLOWED_EMAIL_DOMAINS = 'clsu2.edu.ph,clsu.edu.ph';
process.env.BCRYPT_SALT_ROUNDS = '4';
process.env.EMAIL_PROVIDER = 'console';
