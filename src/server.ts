import Fastify from "fastify";
import Provider from "oidc-provider";
import { createOidcConfig } from "./oidc-config/configuration.ts";
import middie from "@fastify/middie";
import authRoutes from "./auth/auth.routes.ts";
import UserRepository from "./utils/user.repo.ts";
import mysql from "@fastify/mysql";
import formbody from "@fastify/formbody";

const fastify = Fastify({ logger: true });

fastify.register(mysql, {
  connectionString: "mysql://root:password@localhost:3306/oidc",
  promise: true,
});

const userRepository = new UserRepository(fastify);

const configuration = createOidcConfig(userRepository);

const oidc = new Provider("http://localhost:3000", configuration);
fastify.decorate("oidc", oidc);
await fastify.register(middie);

await fastify.register(formbody);
fastify.register(authRoutes);

fastify.use("/oidc", oidc.callback());

fastify.listen({ port: 3000 }, () => {
  console.log(`OIDC Server Started at http://localhost:3000`);
});

// http://localhost:3000/oidc/auth?
// client_id=my-client
// &redirect_uri=http://localhost:7892/oauth
// &response_type=code
// &scope=openid%20profile%20email
// &state=xyz123
// &nonce=random_nonce_123
