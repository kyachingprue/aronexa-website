import { config } from 'dotenv';

config({ path: ['.env.local', '.env'] });

const accounts = [
  {
    uid: 'demo-passenger-001',
    email: 'passenger@aeronexa.io',
    name: 'Sarah Chen',
    role: 'PASSENGER',
    passwordVariable: 'DEMO_PASSENGER_PASSWORD',
  },
  {
    uid: 'demo-agent-001',
    email: 'agent@aeronexa.io',
    name: 'Marcus Vance',
    role: 'AGENT',
    passwordVariable: 'DEMO_AGENT_PASSWORD',
  },
  {
    uid: 'demo-operator-001',
    email: 'operator@aeronexa.io',
    name: 'Capt. Elena Rostova',
    role: 'OPERATOR',
    passwordVariable: 'DEMO_OPERATOR_PASSWORD',
  },
  {
    uid: 'demo-support-001',
    email: 'support@aeronexa.io',
    name: 'Priya Nair',
    role: 'SUPPORT',
    passwordVariable: 'DEMO_SUPPORT_PASSWORD',
  },
  {
    uid: 'demo-admin-001',
    email: 'admin@aeronexa.io',
    name: 'David Mercer',
    role: 'ADMIN',
    passwordVariable: 'DEMO_ADMIN_PASSWORD',
  },
] as const;

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error('SESSION_SECRET must be configured with at least 32 characters.');
}

const credentials = accounts.map((account) => {
  const password = process.env[account.passwordVariable];
  if (!password || password.length < 16) {
    throw new Error(`${account.passwordVariable} must be set to a unique password of at least 16 characters.`);
  }
  return { account, password };
});

if (new Set(credentials.map(({ password }) => password)).size !== accounts.length) {
  throw new Error('Each demo role must use a different password.');
}

const [{ eq }, { db, pool }, { users }, { hashPassword }] = await Promise.all([
  import('drizzle-orm'),
  import('./index.ts'),
  import('./schema.ts'),
  import('../lib/auth-server.ts'),
]);

try {
  await db.transaction(async (tx) => {
    for (const { account, password } of credentials) {
      const [existing] = await tx
        .select({ id: users.id, role: users.role })
        .from(users)
        .where(eq(users.uid, account.uid))
        .limit(1);

      const [emailOwner] = await tx
        .select({ uid: users.uid })
        .from(users)
        .where(eq(users.email, account.email))
        .limit(1);

      if (emailOwner && emailOwner.uid !== account.uid) {
        throw new Error(`Cannot provision ${account.role}: the configured email is already owned by another account.`);
      }

      if (existing) {
        if (existing.role !== account.role) {
          throw new Error(`Cannot provision ${account.role}: the demo account has an unexpected role.`);
        }
        await tx
          .update(users)
          .set({ email: account.email, passwordHash: hashPassword(password), updatedAt: new Date() })
          .where(eq(users.uid, account.uid));
      } else {
        const [created] = await tx
          .insert(users)
          .values({
            uid: account.uid,
            email: account.email,
            name: account.name,
            role: account.role,
            passwordHash: hashPassword(password),
          })
          .onConflictDoNothing()
          .returning({ id: users.id });

        if (!created) {
          throw new Error(`Could not create the ${account.role} demo account because a unique value is already in use.`);
        }
      }
    }
  });
  console.log('Privately configured demo role accounts.');
} finally {
  await pool.end();
}
