import { requireSupabase } from "@/services/supabase";
import { describeDbError } from "@/services/errors";

export async function updateProfile(input: {
  userId: string;
  fullName: string;
  rollNumber: string | null;
}): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("profiles")
    .update({
      full_name: input.fullName,
      roll_number: input.rollNumber,
    })
    .eq("id", input.userId);

  if (error) throw new Error(describeDbError(error));
}
