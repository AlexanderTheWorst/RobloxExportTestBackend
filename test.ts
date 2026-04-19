import { randomBytes } from "node:crypto";

const secret1 = randomBytes(256).toString("hex");
const secret2 = randomBytes(256).toString("hex");
console.log(`${secret1}-${secret2}`);