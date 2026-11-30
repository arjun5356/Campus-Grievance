export interface TicketFilterValues {
  q: string;
  status: string;
  category: string;
  priority: string;
  sla: string;
  department: string;
  mine: boolean;
}

export function readFilters(params: URLSearchParams): TicketFilterValues {
  return {
    q: params.get("q") ?? "",
    status: params.get("status") ?? "",
    category: params.get("category") ?? "",
    priority: params.get("priority") ?? "",
    sla: params.get("sla") ?? "",
    department: params.get("department") ?? "",
    mine: params.get("mine") === "1",
  };
}
