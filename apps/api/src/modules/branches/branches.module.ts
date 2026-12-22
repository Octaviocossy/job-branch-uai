import { Module } from "@nestjs/common";
import { CvVersionsModule } from "../cv-versions/cv-versions.module";
import { PersonaModule } from "../persona/persona.module";
import { BranchArchivedListener } from "./application/listeners/branch-archived.listener";
import { HitoCreatedListener } from "./application/listeners/hito-created.listener";
import { AddFeedbackUseCase } from "./application/use-cases/add-feedback.use-case";
import { AddHitoUseCase } from "./application/use-cases/add-hito.use-case";
import { AgregarCandidatoUseCase } from "./application/use-cases/agregar-candidato.use-case";
import { ArchiveBranchUseCase } from "./application/use-cases/archive-branch.use-case";
import { CloneBranchUseCase } from "./application/use-cases/clone-branch.use-case";
import { CreateBranchUseCase } from "./application/use-cases/create-branch.use-case";
import { GetBranchUseCase } from "./application/use-cases/get-branch.use-case";
import { GetBranchCvUseCase } from "./application/use-cases/get-branch-cv.use-case";
import { GetFeedbackUseCase } from "./application/use-cases/get-feedback.use-case";
import { ListBranchesUseCase } from "./application/use-cases/list-branches.use-case";
import { ListarTodasLasRamasUseCase } from "./application/use-cases/listar-todas-las-ramas.use-case";
import { PostularseUseCase } from "./application/use-cases/postularse.use-case";
import { ReactivarRamaUseCase } from "./application/use-cases/reactivar-rama.use-case";
import { ReasignarRamaUseCase } from "./application/use-cases/reasignar-rama.use-case";
import { BRANCH_REPOSITORY } from "./domain/branch.repository";
import { DrizzleBranchRepository } from "./infrastructure/drizzle-branch.repository";
import { AdminBranchesController } from "./presentation/admin-branches.controller";
import { BranchesController } from "./presentation/branches.controller";
import { PostulacionesController } from "./presentation/postulaciones.controller";

@Module({
  imports: [PersonaModule, CvVersionsModule],
  controllers: [BranchesController, PostulacionesController, AdminBranchesController],
  providers: [
    ListBranchesUseCase,
    GetBranchUseCase,
    CreateBranchUseCase,
    CloneBranchUseCase,
    ArchiveBranchUseCase,
    AddHitoUseCase,
    AddFeedbackUseCase,
    GetFeedbackUseCase,
    PostularseUseCase,
    AgregarCandidatoUseCase,
    ListarTodasLasRamasUseCase,
    ReasignarRamaUseCase,
    ReactivarRamaUseCase,
    GetBranchCvUseCase,
    HitoCreatedListener,
    BranchArchivedListener,
    { provide: BRANCH_REPOSITORY, useClass: DrizzleBranchRepository },
  ],
  exports: [BRANCH_REPOSITORY],
})
export class BranchesModule {}
