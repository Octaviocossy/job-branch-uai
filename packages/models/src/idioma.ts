import { z } from "zod";

// The product speaks Spanish (invariant 30): a schema without a message of its own must not answer in English.
z.config(z.locales.es());
