import type { Video } from "$lib/things/types";
import { API_URL } from '$lib/things/config';
import type { PageServerLoad } from './$types';
import { durations,morevideos, filtertypes } from '$lib/things/remote/data.remote';
export const load: PageServerLoad = async ({ url }) => {

	// Filters come straight from the URL (?column=value). The backend whitelists
	// the columns it recognises, so passing every param through is safe. Reading
	// `url` makes this load re-run whenever the filters change.
	const filters = Object.fromEntries(url.searchParams);

	const [videosData, ftypes] = await Promise.all([
		morevideos({ mostrecentindex: -1, filters }),
		filtertypes()
	]);

	return {
		...videosData,
		durations: durations(),
		// The lightweight filter categories, so the placeholder filter bar is
		// server-rendered before the real (client-loaded) values arrive.
		filtertypes: ftypes.filtertypes?.filters ?? []
	};
};


