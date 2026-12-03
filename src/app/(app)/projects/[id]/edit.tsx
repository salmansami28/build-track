import { useLocalSearchParams } from "expo-router";
import ProjectFormScreen from "@/features/projects/ProjectFormScreen";

export default function EditProjectRoute() {
  const { id, ownerId } = useLocalSearchParams<{ id: string; ownerId: string }>();
  return <ProjectFormScreen projectId={id} ownerId={ownerId} />;
}
