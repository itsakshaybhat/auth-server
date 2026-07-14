import type { KoaContextWithOIDC, Interaction } from "oidc-provider";
import UserRepository from "../utils/user.repo.ts";

export function createOidcConfig(UserRepository: UserRepository) {
  return {
    clients: [
      {
        client_id: "my-client",
        client_secret: "my-strong-secret-password",
        redirect_uris: ["http://localhost:3000/oauth"],
        scope: "openid email profile",
        grant_types: ["authorization_code", "refresh_token"],
      },
    ],
    features:{
      devInteractions:{
        enabled: false,
      }
    },
    claims: {
      openid: ["sub"],
      profile: ["name"],
      email: ["email", "email_verified"],
    },
    interactions: {
      url(ctx: KoaContextWithOIDC, interaction: Interaction) {
        return `/interaction/${interaction.uid}`;
      },
    },
    findAccount: async (ctx: KoaContextWithOIDC, accountId: string) => {

      const user = await UserRepository.findUserById(Number(accountId));

      if (!user) {
        console.log("User not found");
        return undefined;
      }

      return {
        accountId,
        async claims() {
          return {
            sub: accountId,
            name: user.name,
            email: user.email,
            email_verified: !!user.email_verified,
          };
        },
      };
    },
  };
}
