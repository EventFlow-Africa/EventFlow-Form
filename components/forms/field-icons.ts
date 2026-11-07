import {
  AlignLeft, AtSign, Calendar, CheckSquare, CircleDot, Hash, Heading, Link2, List, MapPin, Phone,
  ToggleLeft, Type, Paperclip, User, type LucideIcon,
} from "lucide-react";
import type { FieldType } from "@/lib/form-types";

export const ICONS: Record<FieldType, LucideIcon> = {
  text: Type,
  textarea: AlignLeft,
  email: AtSign,
  tel: Phone,
  number: Hash,
  url: Link2,
  name: User,
  address: MapPin,
  single: CircleDot,
  multiple: CheckSquare,
  dropdown: List,
  yesno: ToggleLeft,
  date: Calendar,
  file: Paperclip,
  heading: Heading,
};