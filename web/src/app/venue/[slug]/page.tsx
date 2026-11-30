import React from "react";
import { getLocalVenues } from "@/lib/venues";
import { VenueClient } from "./VenueClient";

export function generateStaticParams() {
  return getLocalVenues().map((v) => ({ slug: v.slug }));
}

export default async function VenuePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <VenueClient slug={slug} />;
}
