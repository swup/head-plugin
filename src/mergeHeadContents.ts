type ElementCollection = { el: Element; next?: Element | null }[];

export default function mergeHeadContents(
	currentHead: HTMLHeadElement,
	newHead: HTMLHeadElement,
	{ shouldPersist = () => false }: { shouldPersist?: (el: Element) => boolean } = {}
) {
	const currentTags = Array.from(currentHead.children);
	const newChildren = Array.from(newHead.children);

	const addTags = getTagsToAdd(currentTags, newChildren);
	const removeTags = getTagsToRemove(currentTags, newChildren);

	// Remove tags in reverse to keep indexes, keep persistant elements
	removeTags
		.reverse()
		.filter(({ el }) => shouldManageTag(el))
		.filter(({ el }) => !shouldPersist(el))
		.forEach(({ el }) => currentHead.removeChild(el));

	// Insert tag before the next tag that stays in place, i.e. *after* any persisted previous
	// version of itself, to preserve JS variable scope and CSS cascade
	const newAddTags = addTags
		.filter(({ el }) => shouldManageTag(el))
		.map((tag) => {
			let newEl = tag.el.cloneNode(true) as Element;
			currentHead.insertBefore(newEl, tag.next || null);

			return { ...tag, el: newEl };
		});

	return {
		removed: removeTags.map(({ el }) => el),
		added: newAddTags.map(({ el }) => el)
	};
}

function getTagsToRemove(currentEls: Element[], newEls: Element[]): ElementCollection {
	return currentEls.reduce((tags, el) => {
		const isAmongNew = newEls.some((newEl) => compareTags(el, newEl));
		if (!isAmongNew) {
			tags.push({ el });
		}
		return tags;
	}, [] as ElementCollection);
}

function getTagsToAdd(currentEls: Element[], newEls: Element[]): ElementCollection {
	let next: Element | null = null;
	return newEls.reduceRight((tags, el, index) => {
		const currentEl = currentEls.find((currentEl) => compareTags(el, currentEl));
		if (!currentEl) {
			tags.unshift({ el, next });
		} else if (newEls.findIndex((newEl) => compareTags(newEl, el)) === index) {
			// Only the first of several identical tags marks a position
			next = currentEl;
		}
		return tags;
	}, [] as ElementCollection);
}

function shouldManageTag(el: Element) {
	// Let swup manage the title tag
	if (el.localName === 'title') {
		return false;
	}
	// Leave swup theme styles untouched
	if (el.matches('[data-swup-theme]')) {
		return false;
	}
	return true;
}

function compareTags(oldTag: Element, newTag: Element) {
	return oldTag.outerHTML === newTag.outerHTML;
}
