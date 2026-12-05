<script lang="ts">
	import { getFrontendUrl } from '$lib/things/config';
	import type { Video, Coolfunfacts } from '$lib/things/types';
	import {videodb} from '$lib/things/store';
	let { data } = $props();
			 const storedVideos = liveQuery(() =>
      videodb.video.toArray()
    );

    let likedNames = $derived.by( () => {
      return new Set(
        ($storedVideos ?? []).filter((video) => video.liked).map((video) => video.name)
      )
	});
    let watched = $derived.by( () => {
      return  ($storedVideos ?? []).filter((video) => video.watched?? 0 > 0).sort((a,b)=> (b.watched?? 0)  - (a.watched?? 0)).map((video) => video.name
      )
	});
	 import { liveQuery } from "dexie";
	import { durations,morevideos, filters as filtersQuery } from '$lib/things/remote/data.remote';
	import Hover from '$lib/things/followingmouse.svelte';
		async function togglelike(name: string) {
		const existing = await videodb.video.get(name);

	await videodb.video.upsert(name,{
		liked: !(existing?.liked ?? false)
	})
	}
	type FilterOption = { value: string | number; label: string; count: number };
	type FilterGroup = { key: string; label: string; options: FilterOption[] };
	// localisattacker only ever has these two fixed values, so the placeholder
	// bar can render its real (working) buttons while /filterlist is still loading
	// rather than a disabled search box.
	const KILLDEATH_OPTIONS = [
		{ value: 1, label: 'Kills' },
		{ value: 0, label: 'Deaths' }
	];
	// Filter columns that may appear in the URL as ?column=value.
	const FILTER_KEYS = [
		'localisattacker', 'map', 'attackertitan', 'victimtitan',
		'attackerweaponname', 'attackeruid', 'victimuid'
	];
	// The URL is the single source of truth for the active filters, so links are
	// shareable and filters are applied on load. Values are strings here; the
	// backend matches them regardless of the column's stored type.
	let activeFilters = $derived(
		Object.fromEntries([...page.url.searchParams].filter(([k]) => FILTER_KEYS.includes(k)))
	);
	// Loaded filter groups (with value labels), mirrored into state so the tags
	// can be derived independently of the {#await} block below - deriving them
	// inside it left tags intermittently stale after navigation.
	let resolvedGroups = $state<FilterGroup[] | null>(null);
	// Active filters as display tags. Labels come from the loaded groups when
	// available, else fall back to the (blocking-loaded) category label + raw value.
	let activeTags = $derived(
		Object.entries(activeFilters).map(([key, value]) => {
			const group = resolvedGroups?.find((g) => g.key === key);
			const typeLabel =
				group?.label ??
				(data.filtertypes as Array<{ key: string; label: string }>).find((t) => t.key === key)?.label ??
				key;
			const opt = group?.options.find((o) => String(o.value) === String(value));
			return { key, text: `${typeLabel}:${opt?.label ?? value}` };
		})
	);
	// Searchable-dropdown state: which group's list is open, and its search text.
	let openGroup: string | null = $state(null);
	let search: Record<string, string> = $state({});
	// Pages appended after the server's first page. Reset on every navigation
	// (i.e. whenever the URL/filters change) by afterNavigate below.
	let extra: Array<Video> = $state([]);
	// Merge the server's first page with the client-appended pages, newest first
	// and de-duped by name - imprecise backend paging can otherwise repeat a
	// clip, and a duplicate key crashes the keyed {#each} over videos.
	let videos = $derived.by(() => {
		const seen = new Set<string>();
		return [...data.videos, ...extra]
			.sort((a, b) => b.id - a.id)
			.filter((v) => !seen.has(v.name) && seen.add(v.name));
	});
	// Bumped whenever the filters change; passed to <InfiniteLoading> as its
	// identifier so the scroller resets and re-fires loadmore from the top, and
	// used as a generation token so a stale in-flight page can't append itself
	// to the freshly-cleared list.
	let reloadKey = $state(0);
		import { onMount } from 'svelte';
	  import InfiniteLoading, { type StateChanger } from '$lib/things/infinite';
	let durationvars = $derived(data.durations)
	// let durationvars = durations()
	// Load the filter definitions on the client (not via +page.server.ts).
	let filterpromise: ReturnType<typeof filtersQuery> | null = $state(null);
	onMount(async () => {
		filterpromise = filtersQuery();
		const res = await filterpromise;
		if (res?.statuscode === 200 && res.filters?.filters) {
			resolvedGroups = res.filters.filters as FilterGroup[];
		}
	});

	import { goto, afterNavigate } from '$app/navigation';
	// Each navigation (including a filter change written to the URL) drops the
	// appended pages and re-arms the scroller so it reloads from the new, server-
	// rendered first page.
	afterNavigate(() => { extra = []; reloadKey++; });

	async function loadmore(stateChanger: StateChanger) {
		const gen = reloadKey;
		const justloaded: {statuscode:number,videos:Array<Video>} =
			await morevideos({ mostrecentindex: videos.at(-1)?.id ?? -1, filters: activeFilters })
		if (gen !== reloadKey) return; // filters changed mid-flight; drop stale page
		if (justloaded.statuscode == 200){
			if (justloaded.videos.length == 0){
				stateChanger.complete()
				return
			}
			extra = [...extra,...justloaded.videos]
			stateChanger.loaded();
			return
		}


stateChanger.error();

	}

	// Write a new filter set to the URL. The load re-runs with the new params,
	// afterNavigate resets the appended pages, and activeFilters (derived from
	// the URL) updates to match.
	function navigateFilters(params: URLSearchParams) {
		const qs = params.toString();
		goto(qs ? `?${qs}` : page.url.pathname, { keepFocus: true, noScroll: true });
	}
	// Select/replace one column's value, from a dropdown or the localisattacker
	// buttons, then close and clear that dropdown.
	function setFilter(key: string, value: string | number) {
		const params = new URLSearchParams(page.url.searchParams);
		params.set(key, String(value));
		navigateFilters(params);
		openGroup = null;
		search = { ...search, [key]: '' };
	}
	// Remove one active filter (clicking its tag).
	function removeFilter(key: string) {
		const params = new URLSearchParams(page.url.searchParams);
		params.delete(key);
		navigateFilters(params);
	}
	// The attacker/victim options display a player name but carry their uid as
	// the value, so let those two columns be searched by uid as well as by name.
	function optionMatches(opt: FilterOption, key: string, q: string) {
		if (String(opt.label).toLowerCase().includes(q)) return true;
		if ((key === 'attackeruid' || key === 'victimuid') && String(opt.value).toLowerCase().includes(q))
			return true;
		return false;
	}
	// Options for a group's dropdown, narrowed by its current search text.
	function filteredOptions(group: FilterGroup): FilterOption[] {
		const q = (search[group.key] ?? '').toLowerCase();
		return group.options.filter((o) => optionMatches(o, group.key, q));
	}
	// Enter picks the top matching option, if any (otherwise does nothing).
	function selectTop(group: FilterGroup) {
		const top = filteredOptions(group)[0];
		if (top) setFilter(group.key, top.value);
	}
	let FRONTEND_URL = $derived(getFrontendUrl(page.url.origin));
	import './page.css';
	import { page } from '$app/state';
	import { browser } from '$app/environment';
	import { Logo, Star, Eye } from '$lib/things/const.svelte';
	import { getmoredetail } from '$lib/things/remote/data.remote';
	import { includes } from 'valibot';
	let datething: Array<[string, Array<Video>]> = $derived.by(() => {
		let groups = {} as Record<string, Array<Video>>;
		for (const video of videos) {
			const date = new Date(video.timetaken * 1000).toDateString();
			(groups[date] ??= []).push(video);
		}
		for (const group of Object.values(groups)) {
			group.sort((a, b) => b.timetaken - a.timetaken);
		}
		return Object.entries(groups).sort(
			([dateA], [dateB]) => new Date(dateB).getTime() - new Date(dateA).getTime()
		);
	});
	let leaveTimer: ReturnType<typeof setTimeout> | undefined;
	let hoveringvideo: string | null = $state(null);
	let playingVideo: string | null = $state(null);
	let videoEl: HTMLVideoElement | undefined = $state();

	function persistVolume(node: HTMLVideoElement) {
		try {
			const savedVolume = localStorage.getItem('videoserve.volume');
			if (savedVolume !== null) {
				const volume = Number(savedVolume);
				if (Number.isFinite(volume) && volume >= 0 && volume <= 1) node.volume = volume;
			}
			const savedMuted = localStorage.getItem('videoserve.muted');
			if (savedMuted !== null) node.muted = savedMuted === 'true';
		} catch {
			// Playback still works when browser storage is unavailable.
		}

		function saveVolume() {
			try {
				localStorage.setItem('videoserve.volume', String(node.volume));
				localStorage.setItem('videoserve.muted', String(node.muted));
			} catch {
				// Playback still works when browser storage is unavailable.
			}
		}

		node.addEventListener('volumechange', saveVolume);
		return { destroy: () => node.removeEventListener('volumechange', saveVolume) };
	}

	let modalVideoUrl = $derived(
		playingVideo
			? `${FRONTEND_URL}/video/${encodeURIComponent(playingVideo).replace(/%2F/g, '/')}`
			: ''
	);

	async function playVideo(path: string) {
		
		playingVideo = path;
		const existing = await videodb.video.get(path);
		await videodb.video.upsert(path,{
		watched: Math.floor(Date.now() / 1000) 
	}) 
	}

	function closeModal() {
		videoEl?.pause();
		playingVideo = null;
	}

	$effect(() => {
		if (playingVideo && videoEl) {
			videoEl.play();
		}
	});

	let copiedPath: string | null = $state(null);

	function copyTextFallback(text: string) {
		const textarea = document.createElement('textarea');
		textarea.value = text;
		textarea.style.position = 'fixed';
		textarea.style.opacity = '0';
		document.body.appendChild(textarea);
		textarea.focus();
		textarea.select();
		document.execCommand('copy');
		document.body.removeChild(textarea);
	}

	async function copyVideoLink(e: MouseEvent, path: string) {
		e.stopPropagation();
		const encodedPath = encodeURIComponent(path).replace(/%2F/g, '/');
		const url = `${FRONTEND_URL}/video/${encodedPath}`;
		try {
			if (navigator.clipboard) {
				await navigator.clipboard.writeText(url);
			} else {
				copyTextFallback(url);
			}
			copiedPath = path;
			setTimeout(() => {
				if (copiedPath === path) copiedPath = null;
			}, 1000);
		} catch (err) {
			console.error('Failed to copy link:', err);
		}
	}
</script>

<svelte:window
	onkeydown={(e) => {
		if (e.key === 'Escape') closeModal();
	}}
/>

<!-- Placeholder bar (blocking-loaded categories) shown until the real, value-
	 bearing filters arrive on the client. -->
{#snippet skeleton(types: Array<{ key: string; label: string }>)}
	<div class="filterbar">
		{#each types as type (type.key)}
			<div class="filtergroup">
				<span class="filterlabel">{type.label}</span>
				{#if type.key === 'localisattacker'}
					<div class="filteropts">
						{#each KILLDEATH_OPTIONS as opt (opt.value)}
							<button class="filteropt" onclick={() => setFilter(type.key, opt.value)}>{opt.label}</button>
						{/each}
					</div>
				{:else}
					<input class="filtersearch" placeholder={`Search ${String(type.label).toLowerCase()}…`} disabled />
				{/if}
			</div>
		{/each}
	</div>
{/snippet}

<!-- Active-filter tags. Derived at the top level (not inside the {#await}) so
	 they stay reactive after navigation; the container is always rendered so it
	 reserves space whether or not any filters are set. -->
<div class="activefilters">
	{#each activeTags as tag (tag.key)}
		<button class="activetag" aria-label="remove filter" onclick={() => removeFilter(tag.key)}>
			{tag.text}
			<span class="removetag" aria-hidden="true">×</span>
		</button>
	{/each}
</div>

{#if filterpromise}
	{#await filterpromise}
		{@render skeleton(data.filtertypes)}
	{:then res}
		{#if res.statuscode === 200 && res.filters?.filters}
			{@const groups = res.filters.filters as FilterGroup[]}

			<div class="filterbar">
				{#each groups as group (group.key)}
					{#if group.key === 'localisattacker'}
						<div class="filtergroup">
							<span class="filterlabel">{group.label}</span>
							<div class="filteropts">
								{#each group.options as opt (String(opt.value))}
									<button class="filteropt" onclick={() => setFilter(group.key, opt.value)}>{opt.label}</button>
								{/each}
							</div>
						</div>
					{:else}
						<div class="filtergroup filterdropdown">
							<span class="filterlabel">{group.label}</span>
							<input
								class="filtersearch"
								placeholder={`Search ${String(group.label).toLowerCase()}…`}
								value={search[group.key] ?? ''}
								oninput={(e) => { search = { ...search, [group.key]: e.currentTarget.value }; openGroup = group.key; }}
								onfocus={() => (openGroup = group.key)}
								onblur={() => setTimeout(() => { if (openGroup === group.key) openGroup = null; }, 150)}
								onkeydown={(e) => { if (e.key === 'Enter') { e.preventDefault(); selectTop(group); } }}
							/>
							{#if openGroup === group.key}
								<div class="filteroptions">
									{#each filteredOptions(group) as opt (String(opt.value))}
										<button class="filteroption" onclick={() => setFilter(group.key, opt.value)}>{opt.label}</button>
									{/each}
								</div>
							{/if}
						</div>
					{/if}
				{/each}
			</div>
		{:else}
			{@render skeleton(data.filtertypes)}
		{/if}
	{/await}
{:else}
	{@render skeleton(data.filtertypes)}
{/if}

<div class="videosholder">
	{#each datething as [date, videos] (date)}
		<div class="dateholder">
			<div class="date-label">{date}</div>

			<div class="videoholder">
				{#each videos as video (video.name)}
	
					<div
						class="bleh"
						role="presentation"
						onmouseenter={() => {
							if (leaveTimer) clearTimeout(leaveTimer);
							hoveringvideo = video.name;
						}}
						onmouseleave={() => {
							leaveTimer = setTimeout(() => {
								hoveringvideo = null;
							}, 100);
						}}
					>
						<!-- svelte-ignore a11y_consider_explicit_label -->
						<button class="video-card" onclick={() => playVideo(video.name)}>
							<div class="thumbnail-container">
								<!-- {#if browser} -->
								<img
									class="thumbnail"
									src={`${FRONTEND_URL}/thumbnail/${video.name}`}
									alt={`pants I'm broken`}
									loading="lazy"
								/>
								<!-- {:else}
							{@render Logo()}
						{/if} -->
							</div>
							<div class="timestamp">{new Date(video.timetaken * 1000).toLocaleTimeString()}</div>
							<!-- {console.log(video.duration)} -->
							 {#await durationvars} <div class="duration hideme">{  "--:--"} </div>{:then duration}
							 
							<!-- <div class="duration hideme">{duration?.durations[video.name] ?? "--:--"} </div> -->
							<div class="duration counter hideme">{#each { length: video.count }, rank}<div class = "counterdotholder"><div class="counterdot" style = {`z-index: ${-rank}`}></div> </div>{/each}</div>
							
							{/await}
						</button>
						<!-- svelte-ignore a11y_consider_explicit_label -->
						<button onclick={() => playVideo(video.name)} class="play-overlay">
							<div class="play-icon hideme"></div>
						</button>
						<button class="copy-button hideme" onclick={(e) => {copyVideoLink(e, video.name)}}>
							{copiedPath === video.name ? '✓' : '📋'}
						</button>
								<button class="eye-button hideme" onclick={() => {togglelike( video.name)}}>
							{@render Eye("none"  ,(watched.length > 0 && watched[0] == video.name)? "rgba(200,200,255,1)" : (watched.includes(video.name) ? "rgba(100,255,100,1)": "rgba(0,0,0,0.7)" ))}
						</button>
								<button class="like-button hideme" onclick={() => {togglelike( video.name)}}>
							{@render Star("none"  ,likedNames.has(video.name)? "yellow": "rgba(0,0,0,0.7)" )}
						</button>
						{#if hoveringvideo === video.name}
							<Hover>
								<div class="hoverholder">
									{#await getmoredetail(video.name)}
										Loading details
									{:then { detail }}
										{#if detail}
											{#each detail as event}
												{#if !event.error}
													<div class="killholder">
														<div class={event.localisattacker ? "killer": "victim"}>{event.attackername}</div>
														<img
															class="gun"
															src={`gunimages/${event.attackerweaponname}.png`}
															alt={`${event.attackerweaponname}`}
														/>

														<div class={event.localisattacker ? "victim": "killer"}>{event.victimname}</div>
													</div>
												{:else}
													missing damage info :(
												{/if}
											{/each}
										{:else}
											No details found :(
										{/if}
									{/await}
								</div>
							</Hover>
						{/if}
					</div>
					<!-- {JSON.stringify(video)} -->
				{/each}
			</div>
		</div>
	{/each}
</div>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class="modal"
	class:active={playingVideo !== null}
	onclick={(e) => {
		if (e.target === e.currentTarget) closeModal();
	}}
>
	<div class="modal-content">
		<button class="close-modal" onclick={closeModal}>&times;</button>
		{#if playingVideo}
			<!-- svelte-ignore a11y_media_has_caption -->
			<video bind:this={videoEl} use:persistVolume src={modalVideoUrl} controls></video>
		{/if}
	</div>
</div>


  <InfiniteLoading onInfinite={loadmore} distance = {2000} identifier={reloadKey} />
