"use client";

import useSWR from "swr";

import { swrFetcher } from "./api";
import type { Application, Paginated } from "./types";

export function useApplications() {
  const { data, error, isLoading, mutate } = useSWR<Paginated<Application>>(
    "/applications/?page_size=100",
    swrFetcher
  );
  return {
    applications: data?.results ?? [],
    count: data?.count ?? 0,
    error,
    isLoading,
    mutate,
  };
}

export function useApplication(id?: string) {
  const { data, error, isLoading, mutate } = useSWR<Application>(
    id ? `/applications/${id}/` : null,
    swrFetcher
  );
  return { application: data, error, isLoading, mutate };
}
