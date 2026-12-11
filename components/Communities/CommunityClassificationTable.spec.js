import { shallowMount } from '@vue/test-utils';
import CommunityClassificationTable from './CommunityClassificationTable.vue';
import mockEvent from '~/test/unit/mockData/Event';
import mockEvents from '~/test/unit/mockData/Events';

const factory = (mockEvent, mockStore) => {
	return shallowMount(CommunityClassificationTable, {
		...createComponentMocks({ store: mockStore }),
		propsData: { event: mockEvent },
	});
};

describe('CommunityClassificationTable', () => {
	const mockStore = {
		community: {
			state: () => {
				return {
					loading: {
						events: false,
						tools: false,
						datasets: false,
						community: false,
					},
				};
			},
		},
	};
	it('is instantiated', () => {
		const wrapper = factory(mockEvent, mockStore);
		expect(wrapper).toBeTruthy();
	});
	it('maps selected objects IDs to a plain string array with IDs', () => {
		const localThis = { selected: mockEvents };

		expect(
			CommunityClassificationTable.computed.selectedIds.call(localThis)
		).toStrictEqual(['OEBE0020000000', 'OEBE0020000002', 'OEBE0020000001']);
	});

	it.each([
		['/benchmarking/OEBC013', '/benchmarking/OEBC013'],
		['/benchmarking/OEBC013/', '/benchmarking/OEBC013'],
		['/projects/OEBC013', '/scientific/OEBC013'],
		['/projects/OEBC013/', '/scientific/OEBC013'],
	])(
		'builds challenge links from %s without duplicate slashes',
		(path, base) => {
			const context = { $route: { path } };
			const suffix = path.startsWith('/projects/') ? '?from=projects' : '';
			const getChallengeLink = (challengePath) =>
				CommunityClassificationTable.methods.getChallengeLink.call(
					context,
					challengePath
				);

			expect(getChallengeLink('OEBX0130000001')).toBe(
				`${base}/OEBX0130000001${suffix}`
			);
			expect(getChallengeLink('OEBX0130000001/participants')).toBe(
				`${base}/OEBX0130000001/participants${suffix}`
			);
		}
	);
});
