import { shallowMount } from '@vue/test-utils';
import CommunityInfo from './CommunityInfo.vue';
import MockCommunity from '~/test/unit/mockData/Community';

const factory = (mockStore, props = {}) => {
	return shallowMount(CommunityInfo, {
		...createComponentMocks({ store: mockStore }),
		mocks: {
			$vuetify: { breakpoint: {} },
		},
		propsData: { community: MockCommunity, ...props },
	});
};

describe('CommunityInfo', () => {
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
		const wrapper = factory(mockStore);
		expect(wrapper).toBeTruthy();
	});

	it('opens on request and can still be collapsed', async () => {
		const wrapper = factory(mockStore, { initiallyExpanded: true });
		expect(wrapper.find('v-row-stub').attributes('style') || '').not.toContain(
			'display: none'
		);
		await wrapper.find('h1').trigger('click');
		expect(wrapper.find('v-row-stub').attributes('style')).toContain(
			'display: none'
		);
	});

	it('remains collapsed by default', () => {
		const wrapper = factory(mockStore);
		expect(wrapper.find('v-row-stub').attributes('style')).toContain(
			'display: none'
		);
	});
});
