import { mount } from '@vue/test-utils';
import ChallengePlotsPage from '../../pages/benchmarking/_community/_id/index.vue';
import ParticipantsPage from '../../pages/benchmarking/_community/_id/participants.vue';

describe.each([
	['plots', ChallengePlotsPage],
	['participants', ParticipantsPage],
])('%s challenge breadcrumbs', (pageName, Component) => {
	it.each([true, false])(
		'loads the matching community and uses the challenge name (from projects: %s)',
		async (fromProjects) => {
			const getCommunity = jest.fn();
			const challenge = {
				_id: 'challenge-1',
				name: 'Full challenge name',
				challenge_label: 'challenge-acronym',
			};
			const componentMocks = createComponentMocks({
				store: {
					challenge: {
						state: () => ({
							challenge,
							loading: {
								challenge: false,
								datasets: false,
								participants: false,
								metrics: false,
							},
							error: false,
						}),
						getters: {
							challenge: (state) => state.challenge,
							datasetsList: () => [],
							participants: () => [],
							metrics: () => [],
						},
						actions: { getChallenge: jest.fn() },
					},
					community: {
						state: () => ({ community: { _id: 'old', acronym: 'Old name' } }),
						getters: {
							community: (state) => state.community,
							currentEvent: () => null,
						},
						actions: { getCommunity },
					},
				},
			});
			const wrapper = mount(Component, {
				...componentMocks,
				mocks: {
					...componentMocks.mocks,
					$route: {
						params: { community: 'project-1', id: 'challenge-1' },
						query: fromProjects ? { from: 'projects' } : {},
					},
				},
			});
			expect(getCommunity).toHaveBeenCalled();
			expect(wrapper.vm.breadcrumbs.map((item) => item.text)).not.toContain(
				'Old name'
			);
			wrapper.vm.$store.state.community.community = {
				_id: 'project-1',
				acronym: 'Project name',
			};
			await wrapper.vm.$nextTick();
			const texts = wrapper.vm.breadcrumbs.map((item) => item.text);
			expect(texts).toContain('Full challenge name');
			expect(texts).toContain(
				fromProjects ? 'Project name' : 'Project name Events'
			);
			if (pageName === 'participants') {
				expect(
					wrapper.vm.breadcrumbs.find(
						(item) => item.text === 'Full challenge name'
					).disabled
				).toBe(false);
			}
			wrapper.destroy();
		}
	);
});
