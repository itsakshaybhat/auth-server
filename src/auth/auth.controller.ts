import { registerSchema, loginSchema } from "./auth.schema.ts";
import { AuthService } from "./auth.service.ts";
import type { FastifyRequest, FastifyReply, FastifyInstance } from "fastify";
import Provider from "oidc-provider";

export class AuthController {
  private service: AuthService;
  constructor(
    private fastify: FastifyInstance,
    private oidc: Provider,
  ) {
    this.service = new AuthService(fastify);
  }

  register = async (req: FastifyRequest, reply: FastifyReply) => {
    const parsed = registerSchema.safeParse(req.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid input",
        errors: parsed.error,
      });
    }

    const { name, email, password } = parsed.data;

    const existing = await this.service.findUserByEmail(email);

    if (existing) {
      return reply.code(409).send({
        message: "User already exists",
      });
    }

    const user = await this.service.createUser(name, email, password);

    return reply.code(201).send({
      message: "Registered successfully",
      user,
    });
  };

  login = async (req: FastifyRequest, reply: FastifyReply) => {
    const parsed = loginSchema.safeParse(req.body);

    if (!parsed.success) {
      return reply.code(400).send({
        message: "Invalid input",
      });
    }

    const { email, password } = parsed.data;

    const user = await this.service.findUserByEmail(email);

    if (!user) {
      return reply.code(401).send({ message: "Invalid credentials" });
    }

    const valid = await this.service.validatePassword(
      password,
      user.password_hash,
    );

    if (!valid) {
      return reply.code(401).send({ message: "Invalid credentials" });
    }

    return reply.send({
      message: "Login successful",
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
      },
    });
  };

  logout = async (req: FastifyRequest, reply: FastifyReply) => {
    return reply.send({ message: "Logged out" });
  };

  init = async (req: FastifyRequest, reply: FastifyReply) => {
    const authUrl =
      "http://localhost:3000/oidc/auth?client_id=my-client&redirect_uri=http://localhost:3000/oauth&response_type=code&scope=openid%20profile%20email&state=xyz123&nonce=random_nonce_123";
    reply.redirect(authUrl);
  };

  interaction = async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      const { uid } = req.params as { uid: string };

      const details = await this.oidc.interactionDetails(req.raw, reply.raw);

      const { prompt } = details;
      console.log(details, "\n\n");

      if (prompt.name === "login") {
        return reply.type("text/html").send(`
      <form method="POST" action="/interaction/${uid}/login">
        <input name="email" type="email" placeholder="Enter Email" /></br>
        <input name="password" type="password" placeholder="Enter Password"/></br>
        <button type="submit">Login</button>
      </form>
  `);
      }

      if (prompt.name === "consent") {
        const accountId = details.session!.accountId;
        const clientId = details.params.client_id as string;

        const grant = new this.oidc.Grant({
          accountId,
          clientId,
        });

        const scopes =
          (prompt.details.missingOIDCScope as string[] | undefined) ??
          (details.params.scope as string).split(" ");

        grant.addOIDCScope(scopes.join(" "));

        if (prompt.details.missingOIDCClaims) { //This means asking for specific claims
          grant.addOIDCClaims(prompt.details.missingOIDCClaims as string[]);
        }

        const grantId = await grant.save();

        reply.hijack();
        await this.oidc.interactionFinished(
          req.raw,
          reply.raw,
          { consent: { grantId } },
          { mergeWithLastSubmission: true },
        );
        return;
      } else {
        return reply.code(400).send({
          message: `Unsupported interaction prompt: ${prompt.name}`,
        });
      }
    } catch (error: any) {
      console.error(error);
      return reply.code(400).send({
        message: "Invalid or expired interaction session",
      });
    }
  };

  loginInteraction = async (req: FastifyRequest, reply: FastifyReply) => {
    const { email, password } = req.body as {
      email: string;
      password: string;
    };

    const user = await this.service.findUserByEmail(email);

    if (!user) {
      return reply.status(401).send({
        message: "Invalid Credentials",
      });
    }

    const valid = await this.service.validatePassword(
      password,
      user.password_hash,
    );

    if (!valid) {
      return reply.status(401).send({
        message: "Invalid Credentials",
      });
    }

    const result = {
      login: {
        accountId: String(user.id),
      },
    };

    try {
      // console.log("The Reply object from the loginInteraction", reply);
      reply.hijack();
      await this.oidc.interactionFinished(req.raw, reply.raw, result, {
        mergeWithLastSubmission: false,
      });
      return { reply };
    } catch (error: any) {
      console.error(error);
      return reply.code(400).send({ message: "Interaction failed" });
    }
  };

  oauthCallback = async (req: FastifyRequest, reply: FastifyReply) => {
    const { code, state } = req.query as {
      code: string;
      state: string;
    };

    const params = new URLSearchParams();
    params.append("grant_type", "authorization_code");
    params.append("code", code);
    params.append("redirect_uri", "http://localhost:3000/oauth");
    params.append("client_id", "my-client");
    params.append("client_secret", "my-strong-secret-password");

    const response = await fetch("http://localhost:3000/oidc/token", {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: params.toString(),
    });

    const tokens = await response.json();

    // console.log("\n\n", tokens); complete token

    function decodeJWTPayload(token: string) {
      const payload = token.split(".")[1];

      const decoded = Buffer.from(payload!, "base64url").toString("utf-8");
      return JSON.parse(decoded);
    }

    const idTokenClaims = decodeJWTPayload(tokens.id_token);
    // console.log("\nID Token claims: ", idTokenClaims); This shows what are the content of the id-token

    const userinfoResponse = await fetch("http://localhost:3000/oidc/me", {
      headers: {
        Authorization: `Bearer ${tokens.access_token}`,
      },
    });

    const userinfo = await userinfoResponse.json();
    // console.log("\n User Info", userinfo);//This is the user information

    return reply.send({
      message: "Token exchange result",
      state,
      tokens,
      userinfo,
    });
  };
}

// http://localhost:7892/oauth?code=zVcCLbaqyig-Tq49jMm1A0aHucEmt_2YZqRROGT8KLm&state=xyz123&iss=http%3A%2F%2Flocalhost%3A3000
