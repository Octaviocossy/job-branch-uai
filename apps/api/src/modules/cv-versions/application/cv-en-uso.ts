import { ConflictException } from "@nestjs/common";

/** From its first Application, a CvVersion's name, cover letter and file are frozen (RF07, invariant 27). */
export function cvEnUso(): ConflictException {
  return new ConflictException({
    statusCode: 409,
    codigo: "CV_EN_USO",
    message: "Esta versión ya se usó en una postulación: para cambiar el nombre, la carta o el archivo, creá una nueva.",
  });
}
