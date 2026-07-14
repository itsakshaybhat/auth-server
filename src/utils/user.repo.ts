import type { FastifyInstance } from "fastify";

class UserRepository {
  constructor(private fastify: FastifyInstance) {}

  async findUserById(id: number) {
    const [rows]: any = await this.fastify.mysql.query(
      `
        SELECT * FROM users WHERE id = ?;
      `,
      [id],
    );

    return rows?.[0] ?? null;
  }
}

export default UserRepository;
