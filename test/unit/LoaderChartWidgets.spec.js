import { mount } from '@vue/test-utils';
import LoaderChartWidgets from '../../components/Widgets/LoaderChartWidgets.vue';
import '../../plugins/widget-elements';

jest.mock('@inb/oeb-widgets-graphs', () => ({}));

describe('LoaderChartWidgets', () => {
	it('passes the prepared chart data and type to the graph widget', async () => {
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: {
					_id: 'dataset-1',
					dates: { modification: '2026-01-01' },
					datalink: {
						inline_data: {
							visualization: { type: 'bar-plot', metric: 'metric-1' },
							challenge_participants: [
								{ tool_id: 'tool-1', metric_value: 42, stderr: 2 },
							],
						},
					},
				},
				metrics: [],
			},
		});

		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();

		const widget = wrapper.find('widget-element');
		expect(widget.exists()).toBe(true);
		expect(widget.attributes('type')).toBe('bar-plot');
		expect(JSON.parse(widget.attributes('data'))).toMatchObject({
			_id: 'dataset-1',
			inline_data: {
				challenge_participants: [
					{ tool_id: 'tool-1', metric_value: 42, stderr: 2 },
				],
				visualization: { metric: 'metric-1', type: 'bar-plot' },
			},
		});

		wrapper.destroy();
	});

	it('passes box plot summaries and the y-axis to the graph widget', async () => {
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: {
					datalink: {
						inline_data: {
							visualization: {
								type: 'box-plot',
								y_axis: 'metric-1',
								optimization: 'minimum',
							},
						},
					},
					graphData: [
						{
							name: 'tool-1',
							metric_id: 'metric-1',
							q1: 1,
							mean: 2,
							median: 2,
							q3: 3,
							lowerfence: 0,
							upperfence: 4,
						},
					],
				},
				metrics: [],
			},
		});

		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();

		const widget = wrapper.find('widget-element');
		const preparedData = JSON.parse(widget.attributes('data'));
		expect(widget.attributes('type')).toBe('box-plot');
		expect(preparedData.inline_data.visualization).toMatchObject({
			type: 'box-plot',
			y_axis: 'metric-1',
			optimization: 'minimum',
		});
		expect(preparedData.inline_data.challenge_participants[0]).toMatchObject({
			name: 'tool-1',
			metric_id: 'metric-1',
			q1: 1,
			median: 2,
			q3: 3,
		});

		wrapper.destroy();
	});

	it('converts shared database radar data to the graph widget format', async () => {
		const wrapper = mount(LoaderChartWidgets, {
			propsData: {
				data: {
					_id: 'radar-dataset',
					label: 'Tool A',
					dates: { modification: '2026-03-01' },
					datalink: {
						inline_data: {
							visualization: {
								type: 'radar-plot',
								dates: { modification: '2026-04-01' },
							},
							challenge_participants: [
								{ label: 'metric-1', value: 1.2, error: 0.1 },
								{ label: 'metric-2', value: 2.4 },
							],
						},
					},
				},
				metrics: [
					{
						_id: 'database-id',
						_metadata: { 'level_2:metric_id': 'metric-1' },
						title: 'Metric One',
						optimization: 'minimize',
					},
					{ _id: 'metric-2', title: 'Metric Two' },
				],
			},
		});

		await new Promise((resolve) => setTimeout(resolve, 0));
		await wrapper.vm.$nextTick();

		const widget = wrapper.find('widget-element');
		const preparedData = JSON.parse(widget.attributes('data'));
		expect(widget.attributes('type')).toBe('radar-plot');
		expect(preparedData).toMatchObject({
			_id: 'radar-dataset',
			challenge_participants: [
				{
					label: 'Tool A',
					metric_id: 'metric-1',
					values: [{ v: 1.2, e: 0.1 }],
				},
				{
					label: 'Tool A',
					metric_id: 'metric-2',
					values: [{ v: 2.4, e: 0 }],
				},
			],
			visualization: {
				dates: { modification: '2026-04-01' },
				representations: [
					{
						type: 'radar-plot',
						metrics_series: [
							{
								metric_id: 'metric-1',
								title: 'Metric One',
								optimization: 'minimize',
							},
							{ metric_id: 'metric-2', title: 'Metric Two' },
						],
					},
				],
			},
		});

		wrapper.destroy();
	});
});
