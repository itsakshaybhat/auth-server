import type { FastifyInstance } from "fastify";
import { AuthController } from "./auth.controller.ts";

export default async function authRoutes(fastify: FastifyInstance) {
  const controller = new AuthController(fastify, fastify.oidc);

  fastify.post("/register", controller.register);
  fastify.post("/login", controller.login);
  fastify.post("/logout", controller.logout);
  fastify.get("/interaction/:uid", controller.interaction);
  fastify.post("/interaction/:uid/login", controller.loginInteraction);
  fastify.get("/init", controller.init);
  fastify.get("/oauth", controller.oauthCallback);
}
