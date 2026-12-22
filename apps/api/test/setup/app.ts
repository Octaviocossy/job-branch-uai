import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import { AppModule } from "../../src/app.module";
import { type Email, ENVIADOR_EMAIL } from "../../src/modules/notificaciones/domain/canales";

export async function createTestApp(): Promise<{
  app: INestApplication;
  http: ReturnType<INestApplication["getHttpServer"]>;
  /** Every email the app sent, in order: the real sender is replaced. */
  emails: Email[];
}> {
  const emails: Email[] = [];
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(ENVIADOR_EMAIL)
    .useFactory({ factory: () => ({ enviar: async (email: Email) => void emails.push(email) }) })
    .compile();

  const app = moduleRef.createNestApplication();
  await app.init();

  return { app, http: app.getHttpServer(), emails };
}
