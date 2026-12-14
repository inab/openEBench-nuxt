import challenge from '../../store/challenge';

describe('challenge graph data loading', () => {
	it('waits for all graph requests, including when a series needs no request', async () => {
		let resolveBox;
		const state = {
			datasets: [
				{
					_id: 'box',
					datalink: { inline_data: { visualization: { type: 'box-plot' } } },
				},
				{
					_id: 'series',
					datalink: { inline_data: { visualization: { representations: [] } } },
				},
			],
		};
		const commit = jest.fn();
		const action = challenge.actions.getGraphData.call(
			{
				$graphql: {
					$get: () =>
						new Promise((resolve) => {
							resolveBox = resolve;
						}),
				},
			},
			{ state, commit }
		);
		await Promise.resolve();
		expect(commit).not.toHaveBeenCalledWith('setLoading', { datasets: false });
		resolveBox([{ name: 'tool' }]);
		await action;
		expect(commit).toHaveBeenCalledWith('setDatasetGraphData', {
			id: 'box',
			response: [{ name: 'tool' }],
			error: false,
		});
		expect(commit).toHaveBeenLastCalledWith('setLoading', { datasets: false });
	});
});
