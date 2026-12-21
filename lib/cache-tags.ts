import { updateTag } from "next/cache";

export function refreshHeads() {
  updateTag("heads");
}

export function refreshSubheads() {
  updateTag("subheads");
}

export function refreshDonors() {
  updateTag("donors");
}

export function refreshDonorTypes() {
  updateTag("donor-types");
}
