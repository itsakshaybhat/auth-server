import "fastify";
import { MySQLPromisePool } from "@fastify/mysql";
import Provider from "oidc-provider";

declare module "fastify" {
  interface FastifyInstance {
    mysql: MySQLPromisePool;
    oidc: Provider;
  }
}