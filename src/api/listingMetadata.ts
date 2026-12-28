import { api, pageQuery } from '@/lib/api';
import type { Page, PageParams } from '@/types/api';

export type ListingPurpose = 'FOR_RENT' | 'FOR_SALE';
export type SpecInputType = 'NUMBER' | 'TEXT' | 'SELECT';

export interface AdminListingType {
  id: string;
  code: string;
  name: string;
  icon?: string | null;
  allowedPurposes: ListingPurpose[];
  active: boolean;
}

export interface ListingTypeInput {
  code: string;
  name: string;
  icon?: string | null;
  allowedPurposes: ListingPurpose[];
  active: boolean;
}

export interface AdminSpecification {
  id: string;
  code: string;
  name: string;
  icon?: string | null;
  inputType: SpecInputType;
  unit?: string | null;
  options?: string[] | null;
  active: boolean;
}

export interface SpecificationInput {
  code: string;
  name: string;
  icon?: string | null;
  inputType: SpecInputType;
  unit?: string | null;
  options: string[];
  active: boolean;
}

export interface TypeSpecificationLink {
  id: string;
  listingTypeId: string;
  specificationId: string;
  specificationCode: string;
  specificationName: string;
  required: boolean;
  highlight: boolean;
  displayOrder: number;
}

export interface TypeSpecificationLinkInput {
  specificationId: string;
  required: boolean;
  highlight: boolean;
  displayOrder: number;
}

export interface TypeAmenityLink {
  id: string;
  listingTypeId: string;
  amenityId: string;
  amenityName: string;
  displayOrder: number;
}

export interface TypeAmenityLinkInput {
  amenityId: string;
  displayOrder: number;
}

export const listingMetadataApi = {
  types: (page: PageParams) =>
    api.get<Page<AdminListingType>>('/v1/admin/listing-types', pageQuery(page)),
  createType: (body: ListingTypeInput) =>
    api.post<AdminListingType>('/v1/admin/listing-types', body),
  updateType: (id: string, body: ListingTypeInput) =>
    api.patch<AdminListingType>(`/v1/admin/listing-types/${id}`, body),
  toggleTypeActive: (id: string) =>
    api.patch<AdminListingType>(`/v1/admin/listing-types/${id}/toggle-active`),
  disableType: (id: string) => api.delete<void>(`/v1/admin/listing-types/${id}`),

  specifications: (page: PageParams) =>
    api.get<Page<AdminSpecification>>('/v1/admin/listing-types/specifications', pageQuery(page)),
  createSpecification: (body: SpecificationInput) =>
    api.post<AdminSpecification>('/v1/admin/listing-types/specifications', body),
  updateSpecification: (id: string, body: SpecificationInput) =>
    api.patch<AdminSpecification>(`/v1/admin/listing-types/specifications/${id}`, body),
  toggleSpecificationActive: (id: string) =>
    api.patch<AdminSpecification>(`/v1/admin/listing-types/specifications/${id}/toggle-active`),
  disableSpecification: (id: string) =>
    api.delete<void>(`/v1/admin/listing-types/specifications/${id}`),

  typeSpecifications: (typeId: string) =>
    api.get<TypeSpecificationLink[]>(`/v1/admin/listing-types/${typeId}/specifications`),
  linkSpecification: (typeId: string, body: TypeSpecificationLinkInput) =>
    api.post<TypeSpecificationLink>(`/v1/admin/listing-types/${typeId}/specifications`, {
      listingTypeId: typeId,
      ...body,
    }),
  updateSpecificationLink: (linkId: string, body: TypeSpecificationLinkInput) =>
    api.patch<TypeSpecificationLink>(`/v1/admin/listing-types/specification-links/${linkId}`, body),
  unlinkSpecification: (linkId: string) =>
    api.delete<void>(`/v1/admin/listing-types/specification-links/${linkId}`),

  typeAmenities: (typeId: string) =>
    api.get<TypeAmenityLink[]>(`/v1/admin/listing-types/${typeId}/amenities`),
  linkAmenity: (typeId: string, body: TypeAmenityLinkInput) =>
    api.post<TypeAmenityLink>(`/v1/admin/listing-types/${typeId}/amenities`, {
      listingTypeId: typeId,
      ...body,
    }),
  updateAmenityLink: (linkId: string, body: TypeAmenityLinkInput) =>
    api.patch<TypeAmenityLink>(`/v1/admin/listing-types/amenities/${linkId}`, body),
  unlinkAmenity: (linkId: string) =>
    api.delete<void>(`/v1/admin/listing-types/amenities/${linkId}`),
};
