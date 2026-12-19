<script lang="ts" module>
	import { asset } from '$app/paths';

	export type Option = {
		key: string;
		label: string;
		hint: string;
		selected?: boolean;
		// Shown with a badge, whether or not the option is selected
		recommended?: boolean;
		// A thumbnail from the folder `static`
		image?: Parameters<typeof asset>[0];
	};
</script>

<script lang="ts" generics="MyOption extends Option">
	import '../../../style/button.css';
	import { SvelteSet } from 'svelte/reactivity';
	import { untrack } from 'svelte';
	let {
		options,
		allowMultiselect = false,
		// bind:value   for single‑select
		value = $bindable<MyOption | undefined>(undefined),
		// bind:valueList for multi‑select
		valueList = $bindable<MyOption[]>([])
	}: {
		options: MyOption[];
		allowMultiselect?: boolean;
		value?: MyOption | undefined;
		valueList?: MyOption[];
	} = $props();

	/*───────────────────────────────────────────────────────────────────────
	 * Guard: `allowMultiselect` must never change after mount
	 *───────────────────────────────────────────────────────────────────────*/
	let _lockedAllow = untrack(() => allowMultiselect);
	$effect(() => {
		if (allowMultiselect !== _lockedAllow) {
			throw new Error('FormOptionGroup: `allowMultiselect` cannot be changed after mount');
		}
	});

	/*───────────────────────────────────────────────────────────────────────
	 * Internals
	 *───────────────────────────────────────────────────────────────────────*/
	const lookup = new Map<string, MyOption>(untrack(() => options).map((o) => [o.key, o]));
	const selection = new SvelteSet<string>();

	/*───────────────────────────────────────────────────────────────────────
	 * Keep `selection` in sync with the outward binding
	 *───────────────────────────────────────────────────────────────────────*/
	if (_lockedAllow) {
		$effect(() => {
			selection.clear();
			valueList.forEach((o) => {
				if (lookup.has(o.key)) {
					selection.add(o.key);
				}
			});
		});
	} else {
		$effect(() => {
			selection.clear();
			if (value) {
				selection.add(value.key);
			}
		});
	}

	/*───────────────────────────────────────────────────────────────────────
	 * Click handler – mutates both `selection` and the bindables
	 *───────────────────────────────────────────────────────────────────────*/
	function handleClick(option: MyOption) {
		if (_lockedAllow) {
			// toggle membership
			if (selection.has(option.key)) {
				selection.delete(option.key);
			} else {
				selection.add(option.key);
			}
			// push out new list
			valueList = Array.from(selection)
				.map((k) => lookup.get(k))
				.filter(Boolean) as MyOption[];
		} else {
			value = option;
		}
	}
</script>

<div class="option-list">
	{#each options as option (option.key)}
		<label class:selected={selection.has(option.key)} class:with-image={option.image}>
			{#if option.image}
				<img src={asset(option.image)} alt="" width="120" height="80" />
			{/if}
			<span class="choice">
				<button
					class:selected={selection.has(option.key)}
					onclick={() => handleClick(option)}
					aria-pressed={selection.has(option.key)}
				>
					{#if _lockedAllow}<span class="checkbox">
							{selection.has(option.key) ? '☑' : '☐'}
						</span>{/if}
					{option.label}
				</button>
				{#if option.recommended}<span class="badge">Recommended</span>{/if}
			</span>
			<span class="hint">{option.hint}</span>
		</label>
	{/each}
</div>

<style>
	.option-list {
		display: grid;
		grid-template-columns: auto 1fr;
		gap: 0.5rem 1rem;
		max-width: 40rem;
		margin: 0 auto;
	}

	label {
		display: grid;
		grid-template-columns: subgrid;
		grid-column: 1 / -1;
		align-items: center;
		cursor: pointer;
	}

	label button {
		text-align: left;
	}

	.choice {
		display: grid;
	}

	.option-list:has(.with-image) {
		row-gap: 1rem;
	}

	/* The thumbnail on the left, the button above the hint on the right. The
	   outer rows share the remaining height, which centers the button and the
	   hint next to the thumbnail. */
	.with-image {
		grid-template-rows: 1fr auto auto 1fr;
		row-gap: 0;
	}

	.with-image img {
		grid-row: 1 / -1;
		border-radius: 0.5em;
		outline: 1px solid var(--button-border-color);
	}

	.with-image.selected img {
		outline: 2px solid var(--button-selected-bg-color);
	}

	.with-image .choice {
		grid-row: 2;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 0.4rem 0.75rem;
	}

	.with-image .hint {
		grid-row: 3;
		margin-top: 0.4rem;
	}

	.badge {
		padding: 0.15em 0.6em;
		border-radius: 1em;
		background: #1a7f37;
		color: #fff;
		font-size: 0.75em;
	}

	label:not(.selected):hover button {
		border-color: var(--button-hover-border-color);
	}

	label:not(.selected):hover .hint {
		opacity: 0.85;
	}

	label.selected .hint {
		opacity: 1;
	}

	.checkbox {
		margin-right: 0.3em;
	}

	.hint {
		color: var(--button-color);
		font-size: 0.9em;
		opacity: 0.65;
	}
</style>
