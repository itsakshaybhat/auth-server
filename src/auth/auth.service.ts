import bcrypt from "bcrypt";
import type { FastifyInstance } from "fastify";

export class AuthService {
  constructor(private fastify: FastifyInstance) {}

  async findUserByEmail(email: string) {
    const [rows]: any = await this.fastify.mysql.query(
      `SELECT * FROM users WHERE email = ?`,
      [email],
    );

    return rows?.[0] || null;
  }

  async createUser(name: string, email: string, password: string) {
    const password_hash = await bcrypt.hash(password, 10);

    const [result]: any = await this.fastify.mysql.query(
      `
      INSERT INTO users (name, email, password_hash)
      VALUES (?, ?, ?)
      `,
      [name, email, password_hash],
    );

    return {
      id: result.insertId,
      name,
      email,
    };
  }

  async validatePassword(password: string, hash: string) {
    return bcrypt.compare(password, hash);
  };

}
