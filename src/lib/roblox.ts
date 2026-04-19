import { URLSearchParams } from "url";

const robloxEndpoint = "https://apis.roblox.com/oauth"

export function tokenExchange(data: { code: string, grant_type: string, client_id: string, client_secret: string }): Promise<{
    access_token: string,
    refresh_token: string,
    token_type: string,
    expires_in: number,
    id_token: string,
    scope: string
}> {
    return new Promise((resolve, reject) => {
        fetch(`${robloxEndpoint}/v1/token`, {
            method: "POST",
            headers: {
                "content-type": "application/x-www-form-urlencoded"
            },
            body: new URLSearchParams({
                client_id: data.client_id,
                client_secret: data.client_secret,
                grant_type: data.grant_type,
                code: data.code
            })
        }).then(async res => {
            if (!res.ok) throw await res.json();
            return res.json()
        })
            .then(resolve)
            .catch(reject)
    })
}

export function whoami(access_token: string): Promise<{
  sub: string,
  name: string,
  nickname: string,
  preferred_username: string,
  created_at: number,
  profile: string,
  picture: string
}> {
    return new Promise((resolve, reject) => {
        fetch(`${robloxEndpoint}/v1/userinfo`, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${access_token}`
            }
        }).then(async res => {
            if (!res.ok) throw await res.json();
            return res.json()
        })
            .then(resolve)
            .catch(reject)
    })
}