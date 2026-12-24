import { config } from "zod";

// Import Zod from here: by default it compiles its checks with eval, which the content policy refuses
config({ jitless: true });

export * from "zod";
