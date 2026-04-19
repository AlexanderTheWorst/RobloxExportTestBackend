import { tokenExchange, whoami } from "./lib/roblox.js";
import Fastify from "fastify";
import jwt from "jsonwebtoken";

import "dotenv/config";
import { v7 } from "uuid";
import fastifyCors from "@fastify/cors";

const fastify = Fastify();
fastify.register(fastifyCors, {
    origin: "*"
})

const db: Map<string, { refresh_token: string, access_token: string, expires_at: number, updated_at: number, name: string, profile?: string, picture?: string }> = new Map();

const {
    ROBLOX_OAUTH2_CLIENT_ID,
    ROBLOX_OAUTH2_CLIENT_SECRET,
    ROBLOX_OAUTH2_REDIRECT_URI,

    JWT_SECRET
} = process.env as {
    ROBLOX_OAUTH2_CLIENT_SECRET: string,
    ROBLOX_OAUTH2_CLIENT_ID: string,
    ROBLOX_OAUTH2_REDIRECT_URI: string,

    JWT_SECRET: string
};

const sessions: Map<string, { token: string | undefined }> = new Map();

const robloxEndpoint = "https://apis.roblox.com/oauth";

async function urlToBase64(url: string): Promise<string> {
    const res = await fetch(url);
    const buffer = await res.arrayBuffer();

    const base64 = Buffer.from(buffer).toString("base64");

    // Try to preserve mime type
    const contentType = res.headers.get("content-type") || "image/png";

    return `data:${contentType};base64,${base64}`;
}

fastify.register(async (fastify) => {
    fastify.post("/sessioned", (req, res) => {
        const id = v7();
        const url = encodeURI(`${robloxEndpoint}/v1/authorize?client_id=${ROBLOX_OAUTH2_CLIENT_ID}&redirect_uri=${ROBLOX_OAUTH2_REDIRECT_URI}&scope=openid profile asset:read asset:write&response_type=code&state=${id}`);

        sessions.set(id, {
            token: undefined
        });

        console.log("STARTED");

        return {
            id,
            url
        }
    })

    fastify.get<{ Params: {
        sessionId: string
    } }>("/session/:sessionId", (req, res) => {
        return sessions.get(req.params.sessionId);
    })

    fastify.get("/begin", (req, res) => {
        const url = encodeURI(`${robloxEndpoint}/v1/authorize?client_id=${ROBLOX_OAUTH2_CLIENT_ID}&redirect_uri=${ROBLOX_OAUTH2_REDIRECT_URI}&scope=openid profile asset:read asset:write&response_type=code`);
        throw res.redirect(url);
    });

    fastify.get("/callback", (req, res) => {
        const { code, state } = req.query as { code?: string, state?: string }
        if (!code) return res.status(400).send({ error: "Missing code" })

        tokenExchange({
            client_id: ROBLOX_OAUTH2_CLIENT_ID,
            client_secret: ROBLOX_OAUTH2_CLIENT_SECRET,
            grant_type: "authorization_code",
            code
        }).then(async token => {
            try {
                const user = await whoami(token.access_token);

                db.set(user.sub, {
                    access_token: token.access_token,
                    refresh_token: token.refresh_token,
                    expires_at: Date.now() + token.expires_in,
                    updated_at: Date.now(),

                    name: user.name,
                    profile: await urlToBase64(user.profile),
                    picture: await urlToBase64(user.picture)
                });

                const jwtToken = jwt.sign({
                    user_id: user.sub,
                    name: user.name,
                    profile: await urlToBase64(user.profile),
                    picture: await urlToBase64(user.picture),
                    updated_at: Date.now(),
                }, JWT_SECRET);

                if (state) {
                    sessions.set(state, {
                        token: jwtToken
                    });
                } 
                
                return jwtToken;
            } catch (err) {
                return res.status(500).send(err);
            }
        }).catch(err => res.status(501).send(err))
    });
}, { prefix: "oauth2" });

fastify.listen({ port: 9999 }, () => console.log("Listening to port 9999"));