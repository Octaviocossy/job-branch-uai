import { useQuery } from "@tanstack/react-query";
import { postulantes_service } from "@/services/postulantes.service";

export const usePostulantes = () =>
  useQuery({
    queryKey: ["postulantes"],
    queryFn: ({ signal }) => postulantes_service.list(signal),
  });
