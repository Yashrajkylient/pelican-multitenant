export interface HelpSupportType {
  id: number;
  name: string;
}

export interface HelpSupportQuestion {
  id: number;
  questions: string;
  instructions: string;
  is_active: boolean;
  documents: HelpSupportDocument[];
}

export interface HelpSupportDocument {
  id: number;
  doc_url: string;
  doc_type: "image" | "video" | "link";
}

export interface HelpSupportData {
  tenant_id: number;
  support_type_id: number;
  support_type_name: string;
  questions: HelpSupportQuestion[];
}

export interface HelpSupportResponse {
  message: string;
  data: HelpSupportData;
}

export interface HelpSupportTypesResponse {
  message: string;
  data: HelpSupportType[];
}
