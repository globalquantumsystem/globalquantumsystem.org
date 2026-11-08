import { betterAuth } from "better-auth";
import mongoose from "mongoose";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { nextCookies } from "better-auth/next-js";
import { admin, captcha } from "better-auth/plugins";
import connectToDb from "@/config/connectToDb";
import { sendEmail } from "./mail";
import { getEmailVerificationTemplate } from "./email-templates/email-verification";
import { getResetPasswordTemplate } from "./email-templates/reset-password";
import { getPasswordChangeConfirmationTemplate } from "./email-templates/password-change-confirmation";

await connectToDb();

const turnstileSecretKey = process.env.TURNSTILE_SECRET_KEY;
const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

if (Boolean(turnstileSecretKey) !== Boolean(turnstileSiteKey)) {
  throw new Error("Both TURNSTILE_SECRET_KEY and NEXT_PUBLIC_TURNSTILE_SITE_KEY must be configured together.");
}

export const auth = betterAuth({
  database: mongodbAdapter(mongoose.connection.db!),
  user: {
    additionalFields: {
      kyc: {
        type: "json",
        defaultValue: {
          status: "none",
          image: "",
          type: ""
        }
      },

      silverCardSubmitted: {
        type: "boolean",
        required: false
      },
      goldCardSubmitted: {
        type: "boolean",
        required: false
      },
      role: {
        type: "string",
        required: true,
        defaultValue: "user" as "admin" | "user"
      },
      coins: {
        type: "string",
        required: true,
        defaultValue: JSON.stringify({
          BTC: {
            balance: 0,
          },
          "USDT_TRC20": {
            balance: 0,
            network: "TRC20"
          },
          ADA: {
            balance: 0,
          },
          XLM: {
            balance: 0,
          },
          XRP: {
            balance: 0,
          },
          DOGE: {
            balance: 0,
          },
          SOL: {
            balance: 0,
          },
          XAU: {
            balance: 0,
          },
          XAG: {
            balance: 0,
          },
          XPT: {
            balance: 0,
          },
          XPD: {
            balance: 0,
          }
        }),
      },
      walletStatus: {
        type: "string",
        required: true
      }
    }
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }, request) => {
      await Promise.all([
        sendEmail({
          to: user.email,
          subject: "Verify Your Email - Ledger",
          html: getEmailVerificationTemplate(user.name, url)
        }),
        sendEmail({
          to: process.env.EMAIL_USER!,
          subject: "New User Registration",
          html: `
            <h1>New User Registered</h1>
            <p><strong>Name:</strong> ${user.name}</p>
            <p><strong>Email:</strong> ${user.email}</p>
          `
        })
      ])
    },
  },
  emailAndPassword: {
    enabled: true,
    sendResetPassword: async ({ user, url }, request) => {
      await sendEmail({
        to: user.email,
        subject: "Reset Your Password - Ledger",
        html: getResetPasswordTemplate(user.name, url)
      })
    },
    onPasswordReset: async (data, request) => {
      await sendEmail({
        to: data.user.email,
        subject: "Your password has been changed",
        html: getPasswordChangeConfirmationTemplate(data.user.name)
      })
    },
  },
  deleteUser: {
    enabled: true,
  },
  plugins: [
    nextCookies(),
    admin(),
    ...(turnstileSecretKey
      ? [captcha({ provider: "cloudflare-turnstile", secretKey: turnstileSecretKey })]
      : [])
  ]
});

export type User = typeof auth.$Infer.Session["user"];