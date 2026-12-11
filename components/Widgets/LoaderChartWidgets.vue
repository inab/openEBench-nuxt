<template>
	<div>
		<br />
		<widget-element
			v-if="isWidgetLoaded && preparedData"
			:data="preparedData"
			:type="visualizationType"
		></widget-element>
	</div>
</template>
<script>
export default {
	name: 'LoaderChartWidgets',
	props: {
		data: {
			type: Object,
			required: true,
		},
		metrics: {
			type: Array,
			required: false,
			default() {
				return [];
			},
		},
	},
	data() {
		return {
			fetchedData: Object,
			preparedData: null,
			visualizationType: null,
			isWidgetLoaded: false,
		};
	},
	async mounted() {
		this.fetchDataAndRender(this.data);
		await import('@inb/oeb-widgets-graphs');
		this.isWidgetLoaded = true;
	},
	methods: {
		// Prepare data
		fetchDataAndRender(data) {
			// Sets charging status based on data presence
			this.loading = !data;
			const visualization = data.datalink.inline_data.visualization;
			const type = visualization.type;

			if (type === 'radar-plot') {
				const entries = data.datalink.inline_data.challenge_participants;
				const participantLabel = data.label ?? data.name ?? '';
				const dates = visualization.dates ?? data.dates;
				const modification =
					typeof dates === 'object' && dates !== null && 'modification' in dates
						? dates.modification
						: dates ?? null;
				const metricIds = [
					...new Set(
						entries
							.map((entry) => entry.label)
							.filter((metricId) => metricId != null && metricId !== '')
							.map((metricId) => String(metricId))
					),
				];
				const metricsSeries = metricIds.map((metricId) => {
					const metric = this.metrics.find((candidate) => {
						const rawId =
							candidate._metadata?.['level_2:metric_id'] ?? candidate._id;
						return rawId != null && String(rawId) === metricId;
					});

					return {
						metric_id: metricId,
						title:
							metric?.title ||
							metric?.metrics_label ||
							metric?.orig_id ||
							metricId,
						...(metric?.optimization
							? { optimization: metric.optimization }
							: {}),
					};
				});

				this.preparedData = JSON.stringify({
					_id: data._id ?? data.key,
					challenge_participants: entries.map((entry) => ({
						label: participantLabel,
						metric_id: entry.label,
						values: [{ v: entry.value, e: entry.error ?? 0 }],
					})),
					visualization: {
						dates: { modification },
						representations: [
							{
								type: 'radar-plot',
								metrics_series: metricsSeries,
							},
						],
					},
				});
				this.visualizationType = type;
				return;
			}

			// Prepare the data to pass to the component
			const preparedData = {
				_id: data._id,
				dates: data.dates,
				dataset_contact_ids: data.dataset_contact_ids,
				inline_data: {
					challenge_participants: [],
					visualization: {},
				},
			};

			// Prepare specific data for Plots
			if (type === 'bar-plot') {
				// Process challenge_participants data for BarPlot
				data.datalink.inline_data.challenge_participants.forEach(
					(participant) => {
						const preparedParticipant = {
							tool_id: participant.tool_id,
							metric_value: participant.metric_value,
							stderr: participant.stderr,
						};
						preparedData.inline_data.challenge_participants.push(
							preparedParticipant
						);
					}
				);
				// Process visualization data for BarPlot
				const visualization = data.datalink.inline_data.visualization;
				preparedData.inline_data.visualization = {
					metric: visualization.metric,
					type: visualization.type,
				};
			} else if (type === '2D-plot') {
				// Process challenge_participants data for ScatterPlot
				data.datalink.inline_data.challenge_participants.forEach(
					(participant) => {
						const preparedParticipant = {
							tool_id: participant.tool_id,
							metric_x: participant.metric_x,
							stderr_x: participant.stderr_x,
							metric_y: participant.metric_y,
							stderr_y: participant.stderr_y,
						};
						preparedData.inline_data.challenge_participants.push(
							preparedParticipant
						);
					}
				);

				// Process visualization data for ScatterPlot
				const visualization = data.datalink.inline_data.visualization;
				const optimization = visualization.optimization
					? visualization.optimization
					: null;

				let xAxis = null;
				let yAxis = null;

				if (this.metrics.length > 0) {
					const metricNames = this.getMetricsNames(
						visualization.x_axis,
						visualization.y_axis
					);
					xAxis = metricNames.metricX;
					yAxis = metricNames.metricY;
				} else {
					xAxis = visualization.x_axis;
					yAxis = visualization.y_axis;
				}

				preparedData.inline_data.visualization = {
					type: visualization.type,
					x_axis: xAxis,
					y_axis: yAxis,
					optimization,
				};
			} else if (type === 'box-plot') {
				// Process visualization data for ScatterPlot
				const visualization = data.datalink.inline_data.visualization;
				const optimization = visualization.optimization
					? visualization.optimization
					: null;

				preparedData.inline_data.visualization = {
					type: visualization.type,
					y_axis: visualization.y_axis ?? null,
					optimization,
				};

				data.graphData.forEach((participant) => {
					const preparedParticipant = {
						name: participant.name,
						metric_id: participant.metric_id,
						q1: participant.q1,
						mean: participant.mean,
						median: participant.median,
						q3: participant.q3,
						lowerfence: participant.lowerfence,
						upperfence: participant.upperfence,
					};
					preparedData.inline_data.challenge_participants.push(
						preparedParticipant
					);
				});
			} else {
				return null;
			}

			// Check the display type and set the corresponding status
			if (visualization && type) {
				this.preparedData = JSON.stringify(preparedData);
				this.visualizationType = type;
			}
		},

		// Get metrics title
		getMetricsNames(metricX, metricY) {
			if (this.metrics.length === 0) return [];

			const metricNames = { metricX: '', metricY: '' };
			this.metrics.forEach((metric) => {
				const metricId = metric._metadata?.['level_2:metric_id'] ?? metric._id;
				if (metricId === metricX) metricNames.metricX = metric.title;
				if (metricId === metricY) metricNames.metricY = metric.title;
			});

			return metricNames;
		},
	},
};
</script>
